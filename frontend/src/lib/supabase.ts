import { createClient } from "@supabase/supabase-js"

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string

// Same as backend/src/index.html: after Google sends you back, Supabase puts either
// the session or an error in the URL. Grab any error now, before supabase-js
// (created below) cleans up the address bar.
const hashParams = new URLSearchParams(window.location.hash.slice(1))
const queryParams = new URLSearchParams(window.location.search)

export const initialUrlError: string | null =
  hashParams.get("error_description") ||
  queryParams.get("error_description") ||
  hashParams.get("error") ||
  queryParams.get("error")

export const initialCameBackFromGoogle =
  hashParams.has("access_token") || queryParams.has("code") || !!initialUrlError

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

export const BING_DOMAIN = "@binghamton.edu"

export function isBinghamtonEmail(email: string | null | undefined): boolean {
  return (email || "").toLowerCase().endsWith(BING_DOMAIN)
}
