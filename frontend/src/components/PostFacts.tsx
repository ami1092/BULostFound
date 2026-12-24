import type { ReactNode } from "react"
import { CalendarDays, MapPin, UserRound, type LucideIcon } from "lucide-react"

import { locationLabel, type Item } from "@/lib/items"
import { cn, formatDate } from "@/lib/utils"

/** Where, when and (for admins) who, each with an icon. */
export function PostFacts({
  item,
  poster = false,
  oneLine = false,
  className,
}: {
  item: Item
  poster?: boolean
  /** Cuts off long text, so cards in a list stay the same height. */
  oneLine?: boolean
  className?: string
}) {
  return (
    <ul className={cn("space-y-1.5 text-sm", oneLine && "[&>li>span]:truncate", className)}>
      <Fact icon={MapPin} label={locationLabel(item.post_type)}>
        <span className="font-medium text-bing-deep">{item.found_location}</span>
      </Fact>
      {item.created_at && (
        <Fact icon={CalendarDays} label="Posted">
          {formatDate(item.created_at)}
        </Fact>
      )}
      {poster && (
        <Fact icon={UserRound} label="Posted by">
          {item.poster_email ?? "Unknown account"}
        </Fact>
      )}
    </ul>
  )
}

function Fact({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-muted-foreground">
      <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 break-words">
        <span className="sr-only">{label}: </span>
        {children}
      </span>
    </li>
  )
}
