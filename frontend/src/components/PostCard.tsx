import type { ReactNode } from "react"
import { MapPin } from "lucide-react"

import { ItemImage } from "@/components/ItemImage"
import { CategoryBadge } from "@/components/PostBadges"
import { BlurFade } from "@/components/ui/blur-fade"
import type { Item } from "@/lib/items"
import { formatDate } from "@/lib/utils"

/** A grid of post cards. `badges` adds extra badges to each card. */
export function PostGrid({
  items,
  onOpen,
  badges,
}: {
  items: Item[]
  onOpen: (item: Item) => void
  badges?: (item: Item) => ReactNode
}) {
  return (
    <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((item, i) => (
        <li key={item.id}>
          <BlurFade delay={Math.min(i, 12) * 0.04} className="h-full">
            <PostCard item={item} onOpen={() => onOpen(item)} badges={badges?.(item)} />
          </BlurFade>
        </li>
      ))}
    </ul>
  )
}

function PostCard({ item, onOpen, badges }: { item: Item; onOpen: () => void; badges?: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-border bg-card text-left shadow-xs transition-[box-shadow,border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <ItemImage src={item.image_url} alt={item.item_name} />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap gap-1.5">
          <CategoryBadge type={item.item_type} />
          {badges}
        </div>
        <h3 className="font-semibold leading-snug break-words text-foreground group-hover:text-primary">{item.item_name}</h3>
        <p className="line-clamp-2 text-sm break-words text-muted-foreground">{item.item_description}</p>
        <p className="mt-auto flex items-start gap-1.5 pt-1 text-sm font-medium break-words text-bing-deep">
          <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          {item.found_location}
        </p>
        <p className="text-xs text-muted-foreground">Posted {formatDate(item.created_at)}</p>
      </div>
    </button>
  )
}
