import { api } from "@/lib/api"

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

export const markReviewed = (itemId: number) => api(`/items/${itemId}/review`, "POST")
export const requestInfo = (itemId: number, message: string) =>
  api(`/items/${itemId}/info-requests`, "POST", { message })

export const fetchMatches = () => api<Match[]>("/matches")
export const createMatches = (lostItemId: number, foundItemIds: number[]) =>
  api("/matches", "POST", { lost_item_id: lostItemId, found_item_ids: foundItemIds })
export const updateMatch = (id: number, action: "contact" | "confirm" | "reject") =>
  api(`/matches/${id}/${action}`, "POST")

export const fetchAccessRequests = () => api<AccessRequest[]>("/admin-requests")
export const decideAccessRequest = (id: number, action: "approve" | "deny") =>
  api(`/admin-requests/${id}/${action}`, "POST")
export const authorizeAdmin = (email: string) => api("/admins", "POST", { email })
