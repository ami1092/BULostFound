import { Eye, LogOut, ShieldCheck, UserRound } from "lucide-react"
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom"

import { BrandMark } from "@/components/BrandMark"
import { Button, buttonVariants } from "@/components/ui/button"
import { useAccount } from "@/lib/account"
import { useAuth } from "@/lib/auth"
import { cn } from "@/lib/utils"

const STUDENT_LINKS = [
  { to: "/", label: "My posts" },
  { to: "/post", label: "Post an item" },
  { to: "/activity", label: "Activity" },
]

const ADMIN_LINKS = [
  { to: "/admin", label: "Home" },
  { to: "/admin/posts", label: "Posts" },
  { to: "/admin/matching", label: "Matching" },
  { to: "/admin/access", label: "Admin access" },
]

/** Header, navigation and the student-view banner around every signed-in page. */
export function AppLayout() {
  const { signOut } = useAuth()
  const { isAdmin, adminView, setStudentView } = useAccount()
  const navigate = useNavigate()
  const links = adminView ? ADMIN_LINKS : STUDENT_LINKS

  function switchView(student: boolean) {
    setStudentView(student)
    navigate(student ? "/" : "/admin")
  }

  async function handleSignOut() {
    await signOut()
    navigate("/login", { replace: true })
  }

  return (
    <div className="min-h-dvh bg-white">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-primary focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        {isAdmin && !adminView && (
          <div className="bg-bing-deep text-white">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 text-sm sm:px-6">
              <p>You&apos;re viewing the site as a student. Anything you post here is real.</p>
              <Button variant="secondary" onClick={() => switchView(false)}>
                <ShieldCheck aria-hidden />
                Back to admin view
              </Button>
            </div>
          </div>
        )}
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
          <Link
            to={adminView ? "/admin" : "/"}
            aria-label="BU Lost & Found home"
            className="rounded-lg focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <BrandMark />
          </Link>

          <nav aria-label="Main" className="order-last -mx-1 flex w-full gap-1 overflow-x-auto p-1 [scrollbar-width:none] lg:order-none lg:w-auto">
            {links.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                end
                className={({ isActive }) =>
                  cn(
                    "rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                    isActive ? "bg-bing-tint text-bing-deep" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {adminView && (
              <Button variant="outline" className="h-10 gap-2 px-3" onClick={() => switchView(true)}>
                <Eye aria-hidden />
                <span>
                  <span className="max-sm:sr-only">View as </span>
                  <span className="max-sm:capitalize">student</span>
                </span>
              </Button>
            )}
            <Link to="/profile" className={cn(buttonVariants({ variant: "outline" }), "h-10 gap-2 px-3")}>
              <UserRound aria-hidden />
              <span className="max-sm:sr-only">Profile</span>
            </Link>
            <Button variant="outline" onClick={handleSignOut} className="h-10 gap-2 px-3">
              <LogOut aria-hidden />
              <span className="max-sm:sr-only">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <div id="content" tabIndex={-1} className="outline-none">
        <Outlet />
      </div>
    </div>
  )
}
