import { useState } from "react"

import { AccessRequestList } from "@/components/AccessRequestList"
import { PageHero } from "@/components/PageHero"
import { ActionError, LoadError, PreviewNotice } from "@/components/PageStates"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { authorizeAdmin, fetchAccessRequests } from "@/lib/admin"
import { FEATURES } from "@/lib/features"
import { useAction, useResource } from "@/lib/hooks"

export function AdminAccessPage() {
  const { data, error, reload } = useResource(fetchAccessRequests)
  const authorize = useAction()
  const [email, setEmail] = useState("")
  const [added, setAdded] = useState<string | null>(null)

  return (
    <>
      <PageHero title="Admin access">Admins can see every post and email, so only add people you trust.</PageHero>
      <main className="mx-auto max-w-3xl space-y-10 px-4 py-6 sm:px-6 sm:py-8">
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-bing-deep">Pending requests</h2>
          {!FEATURES.accessRequests && (
            <PreviewNotice>Students can&apos;t send requests yet, so this one is an example. Adding by email works.</PreviewNotice>
          )}
          {error ? (
            <LoadError message={error} onRetry={reload} />
          ) : !data ? (
            <p className="text-muted-foreground">Loading…</p>
          ) : data.length === 0 ? (
            <p className="text-muted-foreground">No one is waiting for access.</p>
          ) : (
            <AccessRequestList requests={data} onChanged={reload} />
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-bing-deep">Add an admin by email</h2>
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault()
              const address = email.trim()
              setAdded(null)
              if (!(await authorize.run(() => authorizeAdmin(address)))) return
              setAdded(address)
              setEmail("")
              await reload()
            }}
          >
            <label htmlFor="admin-email" className="text-sm font-medium">
              Their @binghamton.edu email
            </label>
            <div className="mt-1.5 flex flex-col gap-3 sm:flex-row">
              <Input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 rounded-xl px-3.5"
              />
              <Button type="submit" className="h-11 px-5" disabled={authorize.busy || !email.trim()}>
                Make admin
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">They need to have signed in to this site at least once.</p>
            <ActionError message={authorize.error} />
            <p role="status" className="text-sm font-medium text-primary">
              {added && `${added} is now an admin.`}
            </p>
          </form>
        </section>
      </main>
    </>
  )
}
