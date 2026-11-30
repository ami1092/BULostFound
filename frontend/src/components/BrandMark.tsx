import { cn } from "@/lib/utils"

export function BrandMark({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <img src="/baxter/bearcats-logo.svg" alt="" width={44} height={40} className="h-10 w-auto" />
      <span className="leading-tight">
        <span className={cn("block text-base font-bold tracking-tight", inverted ? "text-white" : "text-bing-deep")}>
          BU Lost &amp; Found
        </span>
        <span className={cn("block text-xs", inverted ? "text-white/80" : "text-muted-foreground")}>
          Binghamton University
        </span>
      </span>
    </div>
  )
}
