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

export type Item = {
  id: number
  item_name: string
  item_description: string
  image_url: string
  item_type: ItemType
  found_location: string
  user_id: string | null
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

export class ApiAuthError extends Error {
  reason: "domain" | "expired"
  constructor(reason: "domain" | "expired", message: string) {
    super(message)
    this.reason = reason
  }
}

export type ItemsResult = { items: Item[]; source: "api" | "mock" }

const mock = (): ItemsResult => ({ items: MOCK_ITEMS, source: "mock" })

/**
 * GET /api/items (behind requireAuth). 401/403 become ApiAuthError; anything else
 * that isn't a JSON array (backend down, 5xx, SPA fallback) falls back to mock data.
 */
export async function fetchItems(accessToken: string): Promise<ItemsResult> {
  let res: Response
  try {
    res = await fetch("/api/items", {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  } catch {
    return mock()
  }

  if (res.status === 401 || res.status === 403) {
    const body = (await res.json().catch(() => ({}))) as { message?: string }
    const message =
      body.message ??
      (res.status === 401 ? "Invalid or expired token." : "Access restricted to Binghamton accounts only.")
    throw new ApiAuthError(res.status === 401 ? "expired" : "domain", message)
  }

  if (!res.ok) return mock()
  const data: unknown = await res.json().catch(() => null)
  if (!Array.isArray(data)) return mock()
  return { items: data as Item[], source: "api" }
}

/** Column limits from the items table, enforced client-side before posting. */
export const ITEM_LIMITS = {
  item_name: 255,
  item_description: 200,
  image_url: 2048,
  found_location: 255,
} as const

export type NewItem = Omit<Item, "id">

/**
 * POST /api/items (behind requireAuth). Returns the created row.
 * 401/403 become ApiAuthError; any other failure throws an Error with the server's message.
 */
export async function createItem(accessToken: string, item: NewItem): Promise<Item> {
  let res: Response
  try {
    res = await fetch("/api/items", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(item),
    })
  } catch {
    throw new Error("Couldn't reach the server. Check your connection and try again.")
  }

  type Body = Partial<Item> & { error?: string; message?: string }
  const body = (await res.json().catch(() => null)) as Body | null

  if (res.status === 401 || res.status === 403) {
    const message =
      body?.message ??
      (res.status === 401 ? "Invalid or expired token." : "Access restricted to Binghamton accounts only.")
    throw new ApiAuthError(res.status === 401 ? "expired" : "domain", message)
  }

  if (!res.ok || !body || typeof body.id !== "number") {
    throw new Error(body?.error ?? body?.message ?? `The server couldn't save the item (HTTP ${res.status}).`)
  }
  return body as Item
}
