import {
  FileText,
  GlassWater,
  Glasses,
  KeyRound,
  Laptop,
  Package,
  Shirt,
  Smartphone,
  Wallet,
  type LucideIcon,
} from "lucide-react"

import { api, ApiUnavailableError } from "@/lib/api"
import { MOCK_ITEMS } from "@/mock/items"

/** Mirrors the items table in backend/supabase/migrations. */
export const ITEM_TYPES = [
  "keys",
  "wallet",
  "phone",
  "electronics",
  "clothing",
  "accessories",
  "documents",
  "bottle",
  "other",
] as const

export type ItemType = (typeof ITEM_TYPES)[number]

export type PostType = "lost" | "found"

/** Where a post stands, worked out by the backend. Only admins receive it. */
export type PostStatus = "new" | "in_progress" | "waiting" | "updated" | "matched" | "resolved"

/** An admin's question about a post, and the poster's reply. */
export type InfoRequest = {
  id: number
  message: string
  created_at: string
  response: string | null
  responded_at: string | null
}

/**
 * A match as the poster sees it. Everything that can be null here is only sent once an admin
 * puts the two people in contact, except `location`, which the person searching always sees.
 */
export type StudentMatch = {
  id: number
  status: "possible" | "confirmed"
  created_at: string
  contact_shared: boolean
  item_type: ItemType
  posted_at: string
  location: string | null
  item_name: string | null
  item_description: string | null
  image_url: string | null
  email: string | null
}

export type Item = {
  id: number
  item_name: string
  item_description: string
  image_url: string
  item_type: ItemType
  /** Where a found item was found, or where a lost item was last seen. */
  found_location: string
  user_id: string | null
  post_type: PostType
  created_at: string
  updated_at: string | null
  resolved_at: string | null
  /** Has a possible or confirmed match, so it can't be edited. */
  locked: boolean
  info_requests: InfoRequest[]
  /** Only on your own posts. */
  matches?: StudentMatch[]
  /** Only for admins. */
  status?: PostStatus
  poster_email?: string | null
}

export const ITEM_TYPE_META: Record<ItemType, { label: string; icon: LucideIcon }> = {
  keys: { label: "Keys", icon: KeyRound },
  wallet: { label: "Wallet", icon: Wallet },
  phone: { label: "Phone", icon: Smartphone },
  electronics: { label: "Electronics", icon: Laptop },
  clothing: { label: "Clothing", icon: Shirt },
  accessories: { label: "Accessories", icon: Glasses },
  documents: { label: "Documents", icon: FileText },
  bottle: { label: "Bottle", icon: GlassWater },
  other: { label: "Other", icon: Package },
}

export type ItemsResult = { items: Item[]; source: "api" | "mock" }

/** Falls back to the sample posts when the backend can't answer. */
async function fetchItems(path: string): Promise<ItemsResult> {
  try {
    return { items: await api<Item[]>(path), source: "api" }
  } catch (err) {
    if (err instanceof ApiUnavailableError) return { items: MOCK_ITEMS, source: "mock" }
    throw err
  }
}

/** The signed-in user's own posts. */
export const fetchMyItems = () => fetchItems("/items?scope=mine")

/** Every post, for admins. The backend only sends a student their own. */
export const fetchAllItems = () => fetchItems("/items")

/** Column limits from the items table, enforced client-side before posting. */
export const ITEM_LIMITS = {
  item_name: 255,
  item_description: 200,
  image_url: 2048,
  found_location: 255,
} as const

export type ItemFields = Pick<Item, "item_name" | "item_description" | "item_type" | "found_location">
export type CreatedItem = Pick<Item, "id" | "item_name" | "post_type">

export const createItem = (item: ItemFields & { post_type: PostType; image_url: string }) =>
  api<CreatedItem>("/items", "POST", item)
export const updateItem = (id: number, fields: ItemFields) => api(`/items/${id}`, "PATCH", fields)
export const resolveItem = (id: number) => api(`/items/${id}/resolve`, "POST")
/** Admins must give a reason; it is shown to the poster. */
export const deleteItem = (id: number, reason?: string) => api(`/items/${id}`, "DELETE", { reason })
export const replyToInfoRequest = (id: number, response: string) =>
  api(`/info-requests/${id}/reply`, "POST", { response })

/** Labels for the admin status of a post. Urgent ones are listed on the "Needs action" page. */
export const POST_STATUS_META: Record<PostStatus, { label: string; urgent: boolean }> = {
  new: { label: "New", urgent: true },
  updated: { label: "Updated", urgent: true },
  in_progress: { label: "In progress", urgent: false },
  waiting: { label: "Waiting on student", urgent: false },
  matched: { label: "Matched", urgent: false },
  resolved: { label: "Resolved", urgent: false },
}

/** "Last seen" for a lost post, "Found at" for a found one. */
export const locationLabel = (type: PostType) => (type === "lost" ? "Last seen" : "Found at")

/** Whether the name, description, location or poster email contains the search text. */
export function matchesSearch(item: Item, query: string) {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return [item.item_name, item.item_description, item.found_location, item.poster_email ?? ""].some((field) =>
    field.toLowerCase().includes(q),
  )
}

export const countByType = (items: Item[]) => ({
  lost: items.filter((i) => i.post_type === "lost").length,
  found: items.filter((i) => i.post_type === "found").length,
})
