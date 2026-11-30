import { cn } from "@/lib/utils"

const PHOTO_SRC = "/baxter/baxter-photo.png"
const DEFAULT_ALT = "Baxter the Bearcat on campus"

type BaxterProps = {
  /** "photo": the full wide shot. "portrait": a square crop centered on Baxter. */
  variant?: "photo" | "portrait"
  className?: string
  /** Pass "" when Baxter is purely decorative. */
  alt?: string
}

/**
 * Baxter the Bearcat, Binghamton's mascot.
 * Photo source: binghamton.edu news blog (2014 photo shoot). Binghamton spirit
 * marks need university licensing approval before any public use.
 */
export function Baxter({ variant = "portrait", className, alt = DEFAULT_ALT }: BaxterProps) {
  const portrait = variant === "portrait"
  return (
    <img
      src={PHOTO_SRC}
      alt={alt}
      width={600}
      height={401}
      decoding="async"
      className={cn(
        "bg-bing-tint object-cover",
        portrait ? "aspect-square rounded-2xl object-[25%_center]" : "aspect-[600/401] w-full rounded-2xl",
        className,
      )}
    />
  )
}
