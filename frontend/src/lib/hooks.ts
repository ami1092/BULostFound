import { useCallback, useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"

import { ApiAuthError } from "@/lib/api"
import { authErrorPath } from "@/lib/auth"

const messageOf = (err: unknown) => (err instanceof Error ? err.message : "Something went wrong.")

/** Sends the user to the sign-in error page if that's what went wrong. Returns whether it did. */
function useAuthRedirect() {
  const navigate = useNavigate()
  return useCallback(
    (err: unknown) => {
      if (!(err instanceof ApiAuthError)) return false
      navigate(authErrorPath(err.reason, err.message), { replace: true })
      return true
    },
    [navigate],
  )
}

/** Loads data when the page opens. `load` must be a stable function. Old data stays visible during a reload. */
export function useResource<T>(load: () => Promise<T>) {
  const redirect = useAuthRedirect()
  const [state, setState] = useState<{ data: T | null; error: string | null }>({ data: null, error: null })

  const reload = useCallback(async () => {
    try {
      const data = await load()
      setState({ data, error: null })
    } catch (err) {
      if (!redirect(err)) setState({ data: null, error: messageOf(err) })
    }
  }, [load, redirect])

  useEffect(() => {
    void reload()
  }, [reload])

  return { ...state, reload }
}

/** Runs a button's action while tracking whether it is busy or failed. */
export function useAction() {
  const redirect = useAuthRedirect()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /** Resolves to true if the action worked. */
  const run = useCallback(
    async (action: () => Promise<unknown>) => {
      setBusy(true)
      setError(null)
      try {
        await action()
        return true
      } catch (err) {
        if (!redirect(err)) setError(messageOf(err))
        return false
      } finally {
        setBusy(false)
      }
    },
    [redirect],
  )

  return { busy, error, run }
}
