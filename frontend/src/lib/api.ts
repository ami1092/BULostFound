import { isBinghamtonEmail, supabase } from "@/lib/supabase"

/** The session is no longer accepted; the user has to sign in again. */
export class ApiAuthError extends Error {
  reason: "domain" | "expired"
  constructor(reason: "domain" | "expired", message: string) {
    super(message)
    this.reason = reason
  }
}

/** The backend is down, unreachable or failed unexpectedly. */
export class ApiUnavailableError extends Error {}

/** Calls the backend as the signed-in user and returns the JSON body. */
export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const session = data.session
  if (!session) throw new ApiAuthError("expired", "Your session has ended.")

  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        ...(body !== undefined && { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiUnavailableError("Couldn't reach the server. Check your connection and try again.")
  }

  const json = (await res.json().catch(() => null)) as { error?: string; message?: string } | null
  const message = json?.error ?? json?.message

  if (res.status === 401) throw new ApiAuthError("expired", message ?? "Invalid or expired token.")
  // Other 403s mean "admins only", which must not sign the user out
  if (res.status === 403 && !isBinghamtonEmail(session.user.email)) {
    throw new ApiAuthError("domain", message ?? "Access restricted to Binghamton accounts only.")
  }
  if (res.status >= 500 || (res.ok && json === null)) {
    throw new ApiUnavailableError(message ?? "The server had a problem. Try again in a moment.")
  }
  if (!res.ok) throw new Error(message ?? `Something went wrong (HTTP ${res.status}).`)
  return json as T
}
