import { useEffect, useState } from "react"
import { Navigate, useNavigate } from "react-router-dom"
import { LoaderCircle, LogIn } from "lucide-react"

import { Baxter } from "@/components/Baxter"
import { BrandMark } from "@/components/BrandMark"
import { DotPattern } from "@/components/ui/dot-pattern"
import { ShimmerButton } from "@/components/ui/shimmer-button"
import { authErrorPath, useAuth } from "@/lib/auth"
import { isBinghamtonEmail } from "@/lib/supabase"

export function LoginPage() {
  const { loading, session, signIn, consumeReturnError } = useAuth()
  const navigate = useNavigate()
  const [redirecting, setRedirecting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Came back from Google with an error (e.g. the signup hook rejected a non-BU email)
  useEffect(() => {
    if (loading || session) return
    const returned = consumeReturnError()
    if (returned) navigate(authErrorPath(returned.reason, returned.message), { replace: true })
  }, [loading, session, consumeReturnError, navigate])

  if (!loading && session) {
    return isBinghamtonEmail(session.user.email) ? (
      <Navigate to="/" replace />
    ) : (
      <Navigate to={authErrorPath("domain")} replace state={{ email: session.user.email }} />
    )
  }

  async function handleSignIn() {
    setError(null)
    setRedirecting(true)
    const message = await signIn()
    if (message) {
      setRedirecting(false)
      setError(message)
    }
  }

  const busy = loading || redirecting

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Green brand panel */}
      <section className="relative isolate overflow-hidden bg-bing-green px-6 py-10 text-white sm:px-10 lg:flex lg:flex-col lg:justify-between lg:py-12">
        <DotPattern className="-z-10 text-white/15 [mask-image:radial-gradient(ellipse_at_center,white,transparent_75%)]" width={22} height={22} />
        <BrandMark inverted />
        <div className="mx-auto mt-8 flex max-w-md flex-col items-center text-center lg:mt-0">
          <Baxter variant="photo" className="max-w-xs shadow-2xl ring-4 ring-white/20 sm:max-w-sm lg:max-w-md" />
          <h2 className="mt-6 text-2xl font-bold tracking-tight text-balance sm:text-3xl lg:text-4xl">
            Lost something on campus? Baxter&apos;s on the case.
          </h2>
          <p className="mt-3 hidden text-white/85 sm:block">
            Browse items turned in across Binghamton — from the Library to the Union to East Gym.
          </p>
        </div>
        <p className="hidden text-sm text-white/70 lg:block">Go Bearcats.</p>
      </section>

      {/* Sign-in panel */}
      <section className="flex items-center justify-center bg-white px-6 py-12 sm:px-10">
        <div className="w-full max-w-sm">
          <h1 className="text-3xl font-bold tracking-tight text-bing-deep">Sign in</h1>
          <p className="mt-2 text-muted-foreground">
            Use your <strong className="font-semibold text-foreground">@binghamton.edu</strong> Google account to see
            what&apos;s been found.
          </p>

          <ShimmerButton
            type="button"
            onClick={handleSignIn}
            disabled={busy}
            aria-busy={busy}
            background="#005a43"
            shimmerColor="#bfe3d4"
            borderRadius="12px"
            className="mt-8 h-12 w-full gap-2 text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <LogIn className="size-5" aria-hidden />}
            <span>{loading ? "Checking session…" : redirecting ? "Redirecting to Google…" : "Sign in with Google"}</span>
          </ShimmerButton>

          <div aria-live="polite" className="min-h-6">
            {error && (
              <p role="alert" className="mt-4 text-sm font-medium text-destructive">
                Sign-in failed: {error}
              </p>
            )}
          </div>

          <p className="mt-6 border-t border-border pt-6 text-sm text-muted-foreground">
            Only Binghamton University accounts can sign in. Personal Gmail accounts will be turned away.
          </p>
        </div>
      </section>
    </main>
  )
}
