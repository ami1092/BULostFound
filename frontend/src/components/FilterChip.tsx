import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

export function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors duration-200",
        "focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-white text-foreground hover:border-primary/40 hover:bg-bing-tint",
      )}
    >
      {children}
    </button>
  )
}

/** Switches between lost and found posts. */
export function PostTypeTabs({
  value,
  counts,
  onChange,
}: {
  value: "lost" | "found"
  counts: { lost: number; found: number }
  onChange: (type: "lost" | "found") => void
}) {
  return (
    <div role="group" aria-label="Lost or found posts" className="flex gap-2">
      {(["lost", "found"] as const).map((type) => (
        <FilterChip key={type} active={value === type} onClick={() => onChange(type)}>
          {type === "lost" ? "Lost" : "Found"}
          <span className="tabular-nums opacity-70">{counts[type]}</span>
        </FilterChip>
      ))}
    </div>
  )
}
