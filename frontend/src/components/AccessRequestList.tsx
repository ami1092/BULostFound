import { ActionError } from "@/components/PageStates"
import { Button } from "@/components/ui/button"
import { decideAccessRequest, type AccessRequest } from "@/lib/admin"
import { useAction } from "@/lib/hooks"
import { FEATURES } from "@/lib/features"
import { formatDate } from "@/lib/utils"

/** Pending requests for admin access, with approve and deny buttons. */
export function AccessRequestList({
  requests,
  onChanged,
}: {
  requests: AccessRequest[]
  onChanged: () => Promise<void>
}) {
  const { busy, error, run } = useAction()
  const disabled = busy || !FEATURES.accessRequests

  async function decide(id: number, action: "approve" | "deny") {
    await run(() => decideAccessRequest(id, action))
    await onChanged()
  }

  return (
    <div className="space-y-3">
      <ActionError message={error} />
      <ul className="divide-y divide-border rounded-2xl border border-border">
        {requests.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="font-medium break-all">{r.email}</p>
              <p className="text-sm text-muted-foreground">Requested {formatDate(r.created_at)}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="lg" disabled={disabled} onClick={() => decide(r.id, "deny")}>
                Deny
              </Button>
              <Button size="lg" disabled={disabled} onClick={() => decide(r.id, "approve")}>
                Make admin
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
