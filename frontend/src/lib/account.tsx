import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"

import { api, ApiAuthError } from "@/lib/api"
import { useAuth } from "@/lib/auth"

export type Account = {
  id: string
  email: string
  role: "user" | "admin"
  created_at: string
  /** Status of the latest request for admin access, if there is one. */
  admin_request?: "pending" | "approved" | "denied" | null
}

export const requestAdminAccess = () => api("/admin-requests", "POST")

type Loaded = { userId: string; account: Account | null; authError: ApiAuthError | null }

type AccountContextValue = {
  loading: boolean
  /** null while the backend can't confirm who this is; treat them as a student. */
  account: Account | null
  authError: ApiAuthError | null
  isAdmin: boolean
  /** An admin who is not currently viewing the site as a student. */
  adminView: boolean
  setStudentView: (on: boolean) => void
  reload: () => Promise<void>
}

const AccountContext = createContext<AccountContextValue | null>(null)

/** Holds the id of the admin using the student view, so it lasts through a refresh of this tab. */
const STUDENT_VIEW_KEY = "bulf-student-view"

/**
 * Last account the backend confirmed in this tab, so an admin still sees the admin pages (with sample data)
 * if the backend goes down. Display only: the backend checks the real role on every request.
 */
const ACCOUNT_KEY = "bulf-account"

function readSavedAccount(userId: string): Account | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(ACCOUNT_KEY) ?? "null") as Account | null
    return saved?.id === userId ? saved : null
  } catch {
    return null
  }
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const { loading: authLoading, session } = useAuth()
  const userId = session?.user.id ?? null
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [studentViewId, setStudentViewId] = useState(() => sessionStorage.getItem(STUDENT_VIEW_KEY))

  const reload = useCallback(async () => {
    if (!userId) return
    try {
      const account = await api<Account>("/me")
      sessionStorage.setItem(ACCOUNT_KEY, JSON.stringify(account))
      setLoaded({ userId, account, authError: null })
    } catch (err) {
      const authError = err instanceof ApiAuthError ? err : null
      setLoaded({ userId, account: authError ? null : readSavedAccount(userId), authError })
    }
  }, [userId])

  useEffect(() => {
    if (authLoading) return
    if (userId) {
      void reload()
    } else {
      // Signed out: forget the account and go back to the normal view
      sessionStorage.removeItem(STUDENT_VIEW_KEY)
      sessionStorage.removeItem(ACCOUNT_KEY)
      // oxlint-disable-next-line react/set-state-in-effect
      setStudentViewId(null)
      setLoaded(null)
    }
  }, [authLoading, userId, reload])

  const setStudentView = useCallback(
    (on: boolean) => {
      if (on && userId) sessionStorage.setItem(STUDENT_VIEW_KEY, userId)
      else sessionStorage.removeItem(STUDENT_VIEW_KEY)
      setStudentViewId(on ? userId : null)
    },
    [userId],
  )

  const current = loaded && loaded.userId === userId ? loaded : null
  const account = current?.account ?? null
  const isAdmin = account?.role === "admin"

  const value = useMemo(
    () => ({
      loading: !!userId && !current,
      account,
      authError: current?.authError ?? null,
      isAdmin,
      adminView: isAdmin && studentViewId !== userId,
      setStudentView,
      reload,
    }),
    [userId, current, account, isAdmin, studentViewId, setStudentView, reload],
  )

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
}

export function useAccount() {
  const ctx = useContext(AccountContext)
  if (!ctx) throw new Error("useAccount must be used inside <AccountProvider>")
  return ctx
}
