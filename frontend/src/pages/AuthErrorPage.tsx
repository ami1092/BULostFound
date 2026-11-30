import { useEffect, useRef, useState } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { Clock, ShieldAlert, TriangleAlert, type LucideIcon } from "lucide-react"

import { Baxter } from "@/components/Baxter"
import { BrandMark } from "@/components/BrandMark"
import { Button } from "@/components/ui/button"
import { useAuth, type AuthErrorReason } from "@/lib/auth"
import { isBinghamtonEmail } from "@/lib/supabase"

const COPY: Record<AuthErrorReason, { icon: LucideIcon; title: string; body: string; cta: string }> = {
  domain: {
    icon: ShieldAlert,
    title: "That account isn't from Binghamton",
    body: "BU Lost & Found is only open to Binghamton University students, faculty and staff. Sign in with your @binghamton.edu Google account instead.",
    cta: "Try again with your @binghamton.edu account",
  },
  failed: {
    icon: TriangleAlert,
    title: "We couldn't sign you in",
    body: "Something went wrong while signing in with Google. Give it another try — if it keeps happening, let the BU Lost & Found team know.",
    cta: "Back to sign in",
  },
  expired: {
    icon: Clock,
    title: "Your session has expired",
    body: "For your security you've been signed out. Sign in again to keep browsing found items.",
    cta: "Sign in again",
  },
}

function parseReason(value: string | null): AuthErrorReason {
  return value === "domain" || value === "expired" ? value : "failed"
}

export function AuthErrorPage() {
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { session, signOut } = useAuth()
  const [leaving, setLeaving] = useState(false)

  const reason = parseReason(params.get("reason"))
  const detail = params.get("message")
  const copy = COPY[reason]
  const Icon = copy.icon

  // Remember who tried, before we sign them out
  const stateEmail = (location.state as { email?: string } | null)?.email
  const [triedEmail] = useState(() => stateEmail ?? session?.user.email ?? undefined)

  // A non-Binghamton session must not stay signed in
  useEffect(() => {
    if (session && (reason !== "failed" || !isBinghamtonEmail(session.user.email))) {
      void signOut()
    }
  }, [session, reason, signOut])

  // Move focus to the heading so screen readers announce the error
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => headingRef.current?.focus(), [])

  async function tryAgain() {
    setLeaving(true)
    await signOut()
    navigate("/login", { replace: true })
  }

  return (
    <main className="flex min-h-dvh flex-col bg-bing-tint">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex max-w-6xl items-center px-4 py-3 sm:px-6">
          <BrandMark />
        </div>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <section
          aria-labelledby="auth-error-title"
          className="w-full max-w-lg rounded-2xl border border-border bg-white p-6 text-center shadow-sm sm:p-10"
        >
          <Baxter className="mx-auto w-32 ring-4 ring-bing-tint sm:w-40" />

          <p className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-3 py-1 text-sm font-semibold text-destructive">
            <Icon className="size-4" aria-hidden />
            {reason === "domain" ? "Access restricted" : reason === "expired" ? "Signed out" : "Sign-in error"}
          </p>

          <h1
            id="auth-error-title"
            ref={headingRef}
            tabIndex={-1}
            className="mt-4 text-2xl font-bold tracking-tight text-bing-deep outline-none sm:text-3xl"
          >
            {copy.title}
          </h1>
          <p className="mx-auto mt-3 max-w-prose text-muted-foreground">{copy.body}</p>

          {reason === "domain" && triedEmail && (
            <p className="mt-4 text-sm text-foreground">
              You tried: <span className="font-semibold break-all">{triedEmail}</span>
            </p>
          )}

          <Button
            onClick={tryAgain}
            disabled={leaving}
            className="mt-8 h-auto min-h-11 w-full px-4 py-2.5 text-base font-semibold whitespace-normal"
          >
            {copy.cta}
          </Button>

          {detail && (
            <details className="mt-6 text-left text-sm text-muted-foreground">
              <summary className="cursor-pointer font-medium text-foreground">Technical details</summary>
              <p className="mt-2 rounded-lg bg-muted p-3 font-mono text-xs break-words">{detail}</p>
            </details>
          )}
        </section>
      </div>
    </main>
  )
}
