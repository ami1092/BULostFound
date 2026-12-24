import type { ActivityEvent } from "@/pages/student/ActivityPage"
import type { AccessRequest } from "@/lib/admin"

// Sample data for features the backend doesn't have yet (see src/lib/features.ts).
// Ids refer to the posts in mock/items.ts.

export const MOCK_ACCESS_REQUESTS: AccessRequest[] = [
  { id: 1, email: "sample-student@binghamton.edu", created_at: "2026-11-20T12:00:00Z" },
]

const event = (
  kind: ActivityEvent["kind"],
  at: string,
  item_name: string,
  post_type: ActivityEvent["post_type"],
  detail: string | null = null,
): ActivityEvent => ({ kind, at, item_id: null, item_name, post_type, detail })

export const MOCK_ACTIVITY: ActivityEvent[] = [
  event("match_possible", "2026-11-20T15:00:00Z", "Black bifold wallet", "lost"),
  event("info_requested", "2026-11-19T14:00:00Z", "Keys on a green lanyard", "lost", "Is there anything written on the lanyard?"),
  event("posted", "2026-11-19T15:30:00Z", "Black bifold wallet", "lost"),
  event("posted", "2026-11-18T18:10:00Z", "Keys on a green lanyard", "lost"),
  event("removed", "2026-11-17T10:00:00Z", "Old umbrella", "found", "Posted more than a semester ago."),
]
