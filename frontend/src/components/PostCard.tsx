import type { ReactNode } from "react"

import { ItemImage } from "@/components/ItemImage"
import { CategoryBadge } from "@/components/PostBadges"
import { PostFacts } from "@/components/PostFacts"
import { BlurFade } from "@/components/ui/blur-fade"
import type { Item } from "@/lib/items"

/** A grid of post cards, all the same height. The full text is in the popup. `badges` adds extra badges to each card. */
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
    <ul className="mt-6 grid gap-6 sm:grid-cols-[repeat(auto-fill,minmax(15.5rem,1fr))]">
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
      className="group flex h-full w-full cursor-pointer flex-col rounded-2xl border border-border bg-card p-2 text-left shadow-xs transition-[box-shadow,border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <ItemImage src={item.image_url} alt={item.item_name} className="rounded-xl" />
      <div className="flex flex-1 flex-col gap-2 px-1.5 pt-3 pb-2">
        <div className="flex h-5 gap-1 overflow-hidden">
          <CategoryBadge type={item.item_type} />
          {badges}
        </div>
        <h3 className="line-clamp-1 font-semibold leading-snug break-all text-foreground group-hover:text-primary">{item.item_name}</h3>
        <p className="mb-1 line-clamp-2 min-h-10 text-sm break-words text-muted-foreground">{item.item_description}</p>
        <PostFacts item={item} oneLine className="mt-auto border-t border-border pt-3" />
      </div>
    </button>
  )
}
