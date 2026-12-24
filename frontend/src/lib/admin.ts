import { api } from "@/lib/api"
import { FEATURES } from "@/lib/features"
import { MOCK_ACCESS_REQUESTS } from "@/mock/features"
import { sampleMatching } from "@/mock/matching"

/** Admin-only calls. The backend checks the role on every one of them. */

export type Match = {
  id: number
  lost_item_id: number
  found_item_id: number
  status: "possible" | "confirmed"
  created_at: string
  contact_shared_at: string | null
}

export type AccessRequest = { id: number; email: string; created_at: string }

export const requestInfo = async (itemId: number, message: string) =>
  FEATURES.adminQuestions
    ? api(`/items/${itemId}/info-requests`, "POST", { message })
    : sampleMatching.ask(itemId, message)

export const fetchMatches = async () => (FEATURES.matching ? api<Match[]>("/matches") : sampleMatching.list())
export const createMatches = async (lostItemId: number, foundItemIds: number[]) =>
  FEATURES.matching
    ? api("/matches", "POST", { lost_item_id: lostItemId, found_item_ids: foundItemIds })
    : sampleMatching.create(lostItemId, foundItemIds)
/** Marks a post as checked with nothing matching. A lost post comes back when another item in its category is found. */
export const setNoMatch = async (itemId: number, noMatch: boolean) =>
  FEATURES.matching
    ? api(`/items/${itemId}/no-match`, noMatch ? "POST" : "DELETE")
    : sampleMatching.setNoMatch(itemId, noMatch)
export const updateMatch = async (id: number, action: "contact" | "confirm" | "reject") =>
  FEATURES.matching ? api(`/matches/${id}/${action}`, "POST") : sampleMatching.update(id, action)

export const fetchAccessRequests = async () =>
  FEATURES.accessRequests ? api<AccessRequest[]>("/admin-requests") : MOCK_ACCESS_REQUESTS
export const decideAccessRequest = (id: number, action: "approve" | "deny") =>
  api(`/admin-requests/${id}/${action}`, "POST")
export const authorizeAdmin = (email: string) => api("/admins", "POST", { email })
