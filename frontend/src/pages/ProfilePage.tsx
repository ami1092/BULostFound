import type { ReactNode } from "react"

import { PageHero } from "@/components/PageHero"
import { ActionError, LoadError } from "@/components/PageStates"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { requestAdminAccess, useAccount } from "@/lib/account"
import { useAuth } from "@/lib/auth"
import { FEATURES } from "@/lib/features"
import { useAction, useResource } from "@/lib/hooks"
import { countByType, fetchMyItems } from "@/lib/items"
import { formatDate } from "@/lib/utils"

export function ProfilePage() {
  const { session } = useAuth()
  const { account, isAdmin, reload } = useAccount()
  const { data } = useResource(fetchMyItems)
  const { busy, error, run } = useAction()
  const counts = data?.source === "api" ? countByType(data.items.filter((i) => !i.sample)) : null

  return (
    <>
      <PageHero title="Profile" />
      <main className="mx-auto max-w-3xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
        {!account && <LoadError message="Your account details aren't available right now." onRetry={reload} />}

        <dl className="grid gap-5 rounded-2xl border border-border p-5 sm:grid-cols-2 sm:p-6">
          <Row label="Email">{session?.user.email}</Row>
          <Row label="Account type">
            {account ? <Badge variant={isAdmin ? "default" : "secondary"}>{isAdmin ? "Admin" : "Student"}</Badge> : "Unavailable"}
          </Row>
          <Row label="Joined">{account ? formatDate(account.created_at) : "Unavailable"}</Row>
          <Row label="Your posts">{counts ? `${counts.lost} lost, ${counts.found} found` : "Unavailable"}</Row>
        </dl>

        {account && !isAdmin && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-bing-deep">Admin access</h2>
            {account.admin_request === "pending" ? (
              <p className="text-muted-foreground">Your request is waiting for an admin to review it.</p>
            ) : (
              <>
                <p className="text-muted-foreground">
                  {account.admin_request === "denied"
                    ? "Your last request was denied. You can ask again."
                    : "Admins can see every post and match lost items with found ones. An existing admin has to approve your request."}
                </p>
                <ActionError message={error} />
                <Button
                  className="h-11 px-5"
                  disabled={busy || !FEATURES.accessRequests}
                  onClick={async () => {
                    await run(requestAdminAccess)
                    await reload()
                  }}
                >
                  Request admin access
                </Button>
                {!FEATURES.accessRequests && (
                  <p className="text-sm text-muted-foreground">
                    Requests aren&apos;t available yet. For now, an existing admin can add you by email.
                  </p>
                )}
              </>
            )}
          </section>
        )}
      </main>
    </>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-medium break-words">{children}</dd>
    </div>
  )
}
