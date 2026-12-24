import type { Match } from "@/lib/admin"
import type { Item } from "@/lib/items"
import { MOCK_ITEMS } from "@/mock/items"

// Lets the Matching page be tried out on the sample posts before the backend supports it.
// Nothing is saved: refreshing the page puts everything back.

let matches: Match[] = [
  {
    id: 1,
    lost_item_id: 16,
    found_item_id: 11,
    status: "possible",
    created_at: "2026-11-20T15:00:00Z",
    contact_shared_at: null,
  },
  {
    id: 2,
    lost_item_id: 18,
    found_item_id: 7,
    status: "confirmed",
    created_at: "2026-11-16T15:00:00Z",
    contact_shared_at: "2026-11-16T15:00:00Z",
  },
]
let nextId = 3

const change = (id: number, fields: Partial<Item>) => {
  const item = MOCK_ITEMS.find((i) => i.id === id)
  if (item) Object.assign(item, fields)
}

/** Works out the status again after matches changed. A post whose last match was ruled out has no matches. */
function updateStatus(...ids: number[]) {
  for (const id of ids) {
    const linked = matches.filter((m) => m.lost_item_id === id || m.found_item_id === id)
    const unanswered = MOCK_ITEMS.find((i) => i.id === id)?.info_requests.some((r) => !r.response)
    change(id, {
      no_match_at: linked.length > 0 ? null : new Date().toISOString(),
      status: linked.some((m) => m.status === "confirmed")
        ? "matched"
        : linked.length > 0
          ? "possible"
          : unanswered
            ? "waiting"
            : "no_match",
    })
  }
}

export const sampleMatching = {
  list: () => matches,
  create(lostId: number, foundIds: number[]) {
    const added = foundIds.map((foundId): Match => ({
      id: nextId++,
      lost_item_id: lostId,
      found_item_id: foundId,
      status: "possible",
      created_at: new Date().toISOString(),
      contact_shared_at: null,
    }))
    matches = [...added, ...matches]
    updateStatus(lostId, ...foundIds)
  },
  update(id: number, action: "contact" | "confirm" | "reject") {
    const match = matches.find((m) => m.id === id)
    if (!match) return
    const { lost_item_id, found_item_id } = match
    const contact_shared_at = match.contact_shared_at ?? new Date().toISOString()
    if (action === "contact") {
      matches = matches.map((m) => (m.id === id ? { ...m, contact_shared_at } : m))
    } else if (action === "reject") {
      matches = matches.filter((m) => m.id !== id)
      updateStatus(lost_item_id, found_item_id)
    } else {
      // Confirming one match rules out the others for both posts
      const before = matches.flatMap((m) => [m.lost_item_id, m.found_item_id])
      matches = matches
        .filter((m) => m.id === id || (m.lost_item_id !== lost_item_id && m.found_item_id !== found_item_id))
        .map((m) => (m.id === id ? { ...m, status: "confirmed", contact_shared_at } : m))
      updateStatus(...before)
    }
  },
  ask(id: number, message: string) {
    const item = MOCK_ITEMS.find((i) => i.id === id)
    if (!item) return
    const question = { id: Date.now(), message, created_at: new Date().toISOString(), response: null, responded_at: null }
    change(id, {
      info_requests: [...item.info_requests, question],
      status: item.status === "possible" || item.status === "matched" ? item.status : "waiting",
    })
  },
  remove(id: number) {
    const linked = matches.filter((m) => m.lost_item_id === id || m.found_item_id === id)
    matches = matches.filter((m) => !linked.includes(m))
    updateStatus(...linked.flatMap((m) => [m.lost_item_id, m.found_item_id]))
    const index = MOCK_ITEMS.findIndex((i) => i.id === id)
    if (index >= 0) MOCK_ITEMS.splice(index, 1)
  },
  setNoMatch(id: number, noMatch: boolean) {
    if (noMatch) change(id, { status: "no_match", no_match_at: new Date().toISOString() })
    else change(id, { status: "new", no_match_at: null })
  },
}
