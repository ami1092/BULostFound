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
import { FEATURES } from "@/lib/features"
import { MOCK_ITEMS } from "@/mock/items"
import { sampleMatching } from "@/mock/matching"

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
export type PostStatus = "new" | "updated" | "waiting" | "possible" | "no_match" | "matched" | "resolved"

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
  /** null until the database records when posts are made. */
  created_at: string | null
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
  /** When an admin checked the post and nothing matched it. */
  no_match_at?: string | null
  /** A lost post that needs another look, because a found item in its category was posted after `no_match_at`. */
  new_found?: boolean
  /** An example post that isn't in the database, so it can't be changed. */
  sample?: boolean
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

/** "mock" means the backend couldn't answer, so every item is a sample. */
export type ItemsResult = { items: Item[]; source: "api" | "mock" }

/** Values for the columns the backend doesn't have yet. */
const MISSING_COLUMNS = {
  post_type: "found",
  created_at: null,
  updated_at: null,
  resolved_at: null,
  locked: false,
  info_requests: [],
} satisfies Partial<Item>

/** Example lost posts, shown until real ones can be saved. Ids are raised so they never equal a real post's. */
const SAMPLE_ID_OFFSET = 900_000
const SAMPLE_LOST_ITEMS = MOCK_ITEMS.filter((i) => i.post_type === "lost").map((i) => ({
  ...i,
  id: i.id + SAMPLE_ID_OFFSET,
}))

/** Puts lost posts marked "No matches" back to new once a later found item in their category is posted. */
function reopenLostPosts(items: Item[]): Item[] {
  const newestFound = new Map<ItemType, number>()
  for (const i of items) {
    if (i.post_type !== "found" || i.resolved_at || !i.created_at) continue
    newestFound.set(i.item_type, Math.max(newestFound.get(i.item_type) ?? 0, Date.parse(i.created_at)))
  }
  return items.map((i) =>
    i.post_type === "lost" && i.no_match_at && (newestFound.get(i.item_type) ?? 0) > Date.parse(i.no_match_at)
      ? { ...i, no_match_at: null, new_found: true, status: i.status === "no_match" ? "new" : i.status }
      : i,
  )
}

/** Falls back to the sample posts when the backend can't answer. */
async function fetchItems(path: string): Promise<ItemsResult> {
  try {
    const rows = await api<Item[]>(path)
    const items = rows.map((row) => ({ ...MISSING_COLUMNS, ...row }))
    return { items: FEATURES.lostPosts ? items : [...SAMPLE_LOST_ITEMS, ...items], source: "api" }
  } catch (err) {
    if (err instanceof ApiUnavailableError) return { items: MOCK_ITEMS, source: "mock" }
    throw err
  }
}

/** The signed-in user's own posts. */
export const fetchMyItems = () => fetchItems("/items?scope=mine")

/** Every post, for admins. The backend only sends a student their own. */
export async function fetchAllItems(): Promise<ItemsResult> {
  const result = await fetchItems("/items")
  return { ...result, items: reopenLostPosts(result.items) }
}

/** For pages that only make sense once their feature exists: all sample posts until then. */
export const fetchAllItemsOrSamples = async (ready: boolean): Promise<ItemsResult> =>
  ready ? fetchAllItems() : { items: reopenLostPosts(MOCK_ITEMS), source: "api" }

/** Where a post is on the Matching page, or null for a real post while that page only has sample posts. */
export function matchingPath(item: Item) {
  if (!FEATURES.matching && !item.sample) return null
  const id = item.sample && item.id > SAMPLE_ID_OFFSET ? item.id - SAMPLE_ID_OFFSET : item.id
  return `/admin/matching?${item.post_type === "lost" ? "item" : "found"}=${id}`
}

/** Column limits from the items table, enforced client-side before posting. */
export const ITEM_LIMITS = {
  item_name: 255,
  item_description: 200,
  image_url: 2048,
  found_location: 255,
} as const

export type ItemFields = Pick<Item, "item_name" | "item_description" | "item_type" | "found_location">
export type CreatedItem = Pick<Item, "id" | "item_name">

export const createItem = (item: ItemFields & { post_type: PostType; image_url: string }) =>
  api<CreatedItem>("/items", "POST", item)
/** Leave image_url out to keep the post's current photo; "" removes it. */
export const updateItem = (id: number, fields: ItemFields & { image_url?: string }) =>
  api(`/items/${id}`, "PATCH", fields)

/** Photo types the backend accepts, and the most it takes. */
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"]
export const MAX_IMAGE_MB = 10

/**
 * Uploads an item photo straight to the photo bucket and returns its URL, to send as image_url.
 * The backend hands out a short-lived upload link, so the bucket's keys never reach the browser.
 */
export async function uploadItemImage(file: File): Promise<string> {
  const { uploadUrl, imageUrl } = await api<{ uploadUrl: string; imageUrl: string }>("/uploads/image", "POST", {
    contentType: file.type,
    size: file.size,
  })
  let res: Response
  try {
    res = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file })
  } catch {
    throw new Error("Couldn't upload the photo. Check your connection and try again.")
  }
  if (!res.ok) throw new Error("The photo didn't upload. Try again, or post without it.")
  return imageUrl
}
export const resolveItem = (id: number) => api(`/items/${id}/resolve`, "POST")
/** Admins must give a reason; it is shown to the poster. */
export const deleteItem = async (id: number, reason?: string) =>
  FEATURES.deletePosts ? api(`/items/${id}`, "DELETE", { reason }) : sampleMatching.remove(id)
export const replyToInfoRequest = (id: number, response: string) =>
  api(`/info-requests/${id}/reply`, "POST", { response })

/** Labels for the admin status of a post. Urgent ones need an admin and stand out. */
export const POST_STATUS_META: Record<PostStatus, { label: string; urgent: boolean }> = {
  new: { label: "New", urgent: true },
  updated: { label: "Updated", urgent: true },
  waiting: { label: "Waiting on student", urgent: false },
  possible: { label: "Possible match", urgent: false },
  no_match: { label: "No matches", urgent: false },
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
