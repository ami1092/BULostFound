import type { ReactNode } from "react"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import { LoaderCircle } from "lucide-react"

import { AuthProvider, authErrorPath, useAuth } from "@/lib/auth"
import { isBinghamtonEmail } from "@/lib/supabase"
import { AuthErrorPage } from "@/pages/AuthErrorPage"
import { ItemsPage } from "@/pages/ItemsPage"
import { LoginPage } from "@/pages/LoginPage"
import { PostItemPage } from "@/pages/PostItemPage"

function RequireBinghamton({ children }: { children: ReactNode }) {
  const { loading, session } = useAuth()

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-white" role="status">
        <LoaderCircle className="size-8 animate-spin text-primary" aria-hidden />
        <span className="sr-only">Checking your session…</span>
      </div>
    )
  }
  if (!session) return <Navigate to="/login" replace />
  if (!isBinghamtonEmail(session.user.email)) {
    return <Navigate to={authErrorPath("domain")} replace state={{ email: session.user.email }} />
  }
  return <>{children}</>
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/auth-error" element={<AuthErrorPage />} />
          <Route
            path="/"
            element={
              <RequireBinghamton>
                <ItemsPage />
              </RequireBinghamton>
            }
          />
          <Route
            path="/post"
            element={
              <RequireBinghamton>
                <PostItemPage />
              </RequireBinghamton>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
