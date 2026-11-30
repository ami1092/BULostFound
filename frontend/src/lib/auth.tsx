import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import type { Session } from "@supabase/supabase-js"

import {
  initialCameBackFromGoogle,
  initialUrlError,
  supabase,
} from "@/lib/supabase"

export type AuthErrorReason = "domain" | "failed" | "expired"

/** What went wrong on the way back from Google, read once from the redirect URL. */
export type ReturnError = { reason: AuthErrorReason; message: string }

type AuthState = {
  loading: boolean
  session: Session | null
  initError: string | null
}

type AuthContextValue = AuthState & {
  signIn: () => Promise<string | null>
  signOut: () => Promise<void>
  /** Returns the redirect error (if any) and clears it so it is only handled once. */
  consumeReturnError: () => ReturnError | null
}

const AuthContext = createContext<AuthContextValue | null>(null)

/** The signup hook rejects non-Binghamton emails with this kind of message. */
export function classifyAuthMessage(message: string): AuthErrorReason {
  return /binghamton|domain/i.test(message) ? "domain" : "failed"
}

let pendingUrlError = initialUrlError
let pendingCameBack = initialCameBackFromGoogle
// The redirect result belongs to this page load only; handle it once.
let returnHandled = false

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    loading: true,
    session: null,
    initError: null,
  })

  useEffect(() => {
    let active = true

    ;(async () => {
      // initialize() reports why reading the session from the URL failed, if it did
      const { error: initError } = await supabase.auth.initialize()
      if (initError) console.error("Supabase init error:", initError)
      const {
        data: { session },
        error,
      } = await supabase.auth.getSession()
      if (!active) return
      setState({
        loading: false,
        session,
        initError: initError?.message ?? error?.message ?? null,
      })
    })()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setState((s) => ({ ...s, session }))
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin + window.location.pathname,
        queryParams: { hd: "binghamton.edu" }, // only filters Google's account picker, not real security
      },
    })
    return error ? error.message : null
  }, [])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  const consumeReturnError = useCallback((): ReturnError | null => {
    if (returnHandled) return null
    returnHandled = true
    const urlError = pendingUrlError
    const cameBack = pendingCameBack
    pendingUrlError = null
    pendingCameBack = false

    if (urlError) {
      const message = urlError.replace(/\+/g, " ")
      return { reason: classifyAuthMessage(message), message }
    }
    if (state.initError) {
      return { reason: classifyAuthMessage(state.initError), message: state.initError }
    }
    if (cameBack && !state.session) {
      return {
        reason: "failed",
        message: "Came back from Google, but no session was created.",
      }
    }
    return null
  }, [state.initError, state.session])

  const value = useMemo(
    () => ({ ...state, signIn, signOut, consumeReturnError }),
    [state, signIn, signOut, consumeReturnError],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>")
  return ctx
}

export function authErrorPath(reason: AuthErrorReason, message?: string) {
  const params = new URLSearchParams({ reason })
  if (message) params.set("message", message)
  return `/auth-error?${params.toString()}`
}
