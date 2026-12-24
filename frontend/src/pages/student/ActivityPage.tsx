import { Link } from "react-router-dom"

import { PageHero } from "@/components/PageHero"
import { EmptyState, LoadError, LoadingGrid, PreviewNotice } from "@/components/PageStates"
import { api } from "@/lib/api"
import { FEATURES } from "@/lib/features"
import { useResource } from "@/lib/hooks"
import type { PostType } from "@/lib/items"
import { formatDateTime } from "@/lib/utils"
import { MOCK_ACTIVITY } from "@/mock/features"

type ActivityKind =
  | "posted"
  | "edited"
  | "resolved"
  | "deleted"
  | "removed"
  | "match_possible"
  | "match_contact"
  | "match_confirmed"
  | "match_rejected"
  | "info_requested"
  | "info_replied"
  | "admin_requested"
  | "admin_approved"
  | "admin_denied"

export type ActivityEvent = {
  kind: ActivityKind
  at: string
  /** null when there is no post to open, e.g. because it was deleted. */
  item_id: number | null
  item_name: string | null
  post_type: PostType | null
  /** The deletion reason, the admin's question or your reply. */
  detail: string | null
}

const fetchActivity = async () => (FEATURES.activity ? api<ActivityEvent[]>("/activity") : MOCK_ACTIVITY)

function describe({ kind, item_name, post_type }: ActivityEvent): string {
  const lost = post_type === "lost"
  switch (kind) {
    case "posted":
      return `You posted a ${post_type} item: ${item_name}`
    case "edited":
      return `You last edited ${item_name}`
    case "resolved":
      return `You marked ${item_name} as resolved`
    case "deleted":
      return `You deleted ${item_name}`
    case "removed":
      return `An admin deleted ${item_name}`
    case "match_possible":
      return lost ? `Possible match found for your lost item: ${item_name}` : `${item_name}, which you found, may match someone's lost item`
    case "match_contact":
      return `An admin put you in contact with someone about ${item_name}`
    case "match_confirmed":
      return `The match for ${item_name} was confirmed`
    case "match_rejected":
      return `A match for ${item_name} was ruled out`
    case "info_requested":
      return `An admin asked a question about ${item_name}`
    case "info_replied":
      return `You replied to a question about ${item_name}`
    case "admin_requested":
      return "You requested admin access"
    case "admin_approved":
      return "Your request for admin access was approved"
    case "admin_denied":
      return "Your request for admin access was denied"
  }
}

export function ActivityPage() {
  const { data, error, reload } = useResource(fetchActivity)
  return (
    <>
      <PageHero title="Activity">Updates on your posts, matches and requests.</PageHero>
      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        {!FEATURES.activity && <PreviewNotice>These are examples of the updates you&apos;ll see here.</PreviewNotice>}
        {error ? (
          <LoadError message={error} onRetry={reload} />
        ) : !data ? (
          <LoadingGrid />
        ) : data.length === 0 ? (
          <EmptyState title="No activity yet">Post an item and updates will show up here.</EmptyState>
        ) : (
          <ul className="divide-y divide-border">
            {data.map((event, i) => (
              <li key={i} className="space-y-1 py-4">
                <p className="font-medium break-words">
                  {event.item_id ? (
                    <Link to={`/?post=${event.item_id}`} className="text-primary underline-offset-4 hover:underline">
                      {describe(event)}
                    </Link>
                  ) : (
                    describe(event)
                  )}
                </p>
                {event.detail && (
                  <p className="text-sm break-words">
                    {event.kind === "removed" && "Reason: "}
                    {event.detail}
                  </p>
                )}
                <p className="text-sm text-muted-foreground">{formatDateTime(event.at)}</p>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  )
}
