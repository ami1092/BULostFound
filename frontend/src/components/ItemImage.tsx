import { useState } from "react"

import { cn } from "@/lib/utils"

/** Item photo, or a solid Binghamton-green "No image for item" panel when there is no usable image. */
export function ItemImage({
  src,
  alt,
  className,
}: {
  src: string
  alt: string
  className?: string
}) {
  const [failed, setFailed] = useState(false)

  if (!src || failed) {
    return (
      <div
        className={cn("@container grid aspect-[3/2] w-full place-items-center bg-bing-green px-2 text-center", className)}
        role="img"
        aria-label="No image for item"
      >
        <span className="text-xs leading-tight font-semibold text-balance text-white @[9rem]:text-base @[15rem]:text-xl" aria-hidden>
          No image for item
        </span>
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
