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
        className={cn("grid aspect-[3/2] w-full place-items-center bg-bing-green px-4 text-center", className)}
        role="img"
        aria-label="No image for item"
      >
        <span className="text-xl font-bold tracking-tight text-white sm:text-2xl" aria-hidden>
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
