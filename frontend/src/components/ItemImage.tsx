import { useState } from "react"

import { ITEM_TYPE_META, type ItemType } from "@/lib/items"
import { cn } from "@/lib/utils"

/** Item photo, or a branded type-icon panel when there is no usable image. */
export function ItemImage({
  src,
  alt,
  type,
  className,
}: {
  src: string
  alt: string
  type: ItemType
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const meta = ITEM_TYPE_META[type] ?? ITEM_TYPE_META.other
  const Icon = meta.icon

  if (!src || failed) {
    return (
      <div
        className={cn("grid aspect-[3/2] place-items-center bg-bing-tint text-primary", className)}
        role="img"
        aria-label={`${meta.label} — no photo`}
      >
        <Icon className="size-12 opacity-80" strokeWidth={1.5} aria-hidden />
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      width={600}
      height={400}
      onError={() => setFailed(true)}
      className={cn("aspect-[3/2] w-full bg-muted object-cover", className)}
    />
  )
}
