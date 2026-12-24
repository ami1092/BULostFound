import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom"

import { AppLayout } from "@/components/AppLayout"
import { LoadingScreen } from "@/components/PageStates"
import { AccountProvider, useAccount } from "@/lib/account"
import { AuthProvider, authErrorPath, useAuth } from "@/lib/auth"
import { isBinghamtonEmail } from "@/lib/supabase"
import { AdminAccessPage } from "@/pages/admin/AdminAccessPage"
import { AllPostsPage } from "@/pages/admin/AllPostsPage"
import { MatchingPage } from "@/pages/admin/MatchingPage"
import { NeedsActionPage } from "@/pages/admin/NeedsActionPage"
import { AuthErrorPage } from "@/pages/AuthErrorPage"
import { LoginPage } from "@/pages/LoginPage"
import { ProfilePage } from "@/pages/ProfilePage"
import { ActivityPage } from "@/pages/student/ActivityPage"
import { EditPostPage } from "@/pages/student/EditPostPage"
import { MyPostsPage } from "@/pages/student/MyPostsPage"
import { PostItemPage } from "@/pages/student/PostItemPage"

/** Signed in with a Binghamton account, and we know whether they are an admin. */
function RequireBinghamton() {
  const { loading, session } = useAuth()
  const account = useAccount()

  if (loading) return <LoadingScreen label="Checking your session…" />
  if (!session) return <Navigate to="/login" replace />
  if (!isBinghamtonEmail(session.user.email)) {
    return <Navigate to={authErrorPath("domain")} replace state={{ email: session.user.email }} />
  }
  if (account.authError) {
    return <Navigate to={authErrorPath(account.authError.reason, account.authError.message)} replace />
  }
  if (account.loading) return <LoadingScreen label="Loading your account…" />
  return <AppLayout />
}

/** Only decides which pages to show. The backend checks the role again on every admin request. */
function RequireAdminView() {
  const { adminView } = useAccount()
  return adminView ? <Outlet /> : <Navigate to="/" replace />
}

function Home() {
  const { adminView } = useAccount()
  return adminView ? <Navigate to="/admin" replace /> : <MyPostsPage />
}

export default function App() {
  return (
    <AuthProvider>
      <AccountProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/auth-error" element={<AuthErrorPage />} />
            <Route element={<RequireBinghamton />}>
              <Route path="/" element={<Home />} />
              <Route path="/post" element={<PostItemPage />} />
              <Route path="/posts/:id/edit" element={<EditPostPage />} />
              <Route path="/activity" element={<ActivityPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/admin" element={<RequireAdminView />}>
                <Route index element={<NeedsActionPage />} />
                <Route path="posts" element={<AllPostsPage />} />
                <Route path="matching" element={<MatchingPage />} />
                <Route path="access" element={<AdminAccessPage />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AccountProvider>
    </AuthProvider>
  )
}
