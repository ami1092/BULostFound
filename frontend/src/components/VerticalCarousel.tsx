import { useEffect, useRef, useState, type ReactNode } from "react"
import { ChevronDown, ChevronUp } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** A column of cards that scrolls on its own and settles on a card. Children must be <li> elements. */
export function VerticalCarousel({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLUListElement>(null)
  const [canScroll, setCanScroll] = useState({ up: false, down: false })

  function update() {
    const list = ref.current
    if (!list) return
    const up = list.scrollTop > 4
    const down = list.scrollTop + list.clientHeight < list.scrollHeight - 4
    setCanScroll((now) => (now.up === up && now.down === down ? now : { up, down }))
  }

  // Cards can be added, removed or resized without a scroll event
  useEffect(() => {
    const list = ref.current
    if (!list) return
    const resize = new ResizeObserver(update)
    const observe = () => {
      resize.disconnect()
      resize.observe(list)
      for (const card of list.children) resize.observe(card)
      update()
    }
    const changes = new MutationObserver(observe)
    changes.observe(list, { childList: true })
    observe()
    return () => {
      resize.disconnect()
      changes.disconnect()
    }
  }, [])

  /** Moves to the card before or after the one at the top. */
  function step(direction: 1 | -1) {
    const list = ref.current
    if (!list) return
    const top = list.getBoundingClientRect().top
    const offsets = [...list.children].map((card) => card.getBoundingClientRect().top - top)
    const next = direction === 1 ? offsets.find((y) => y > 8) : offsets.findLast((y) => y < -8)
    if (next === undefined) return
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    list.scrollBy({ top: next, behavior: calm ? "auto" : "smooth" })
  }

  return (
    <div className={cn("flex min-h-0 flex-col gap-2", className)}>
      <ul
        ref={ref}
        onScroll={update}
        tabIndex={0}
        aria-label={label}
        className="soft-scroll min-h-0 flex-1 snap-y snap-proximity space-y-3 overflow-y-auto overscroll-contain rounded-xl pr-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&>li]:snap-start"
      >
        {children}
      </ul>
      {(canScroll.up || canScroll.down) && (
        <div className="flex justify-center gap-2">
          <Button variant="outline" size="icon-lg" className="rounded-full" disabled={!canScroll.up} onClick={() => step(-1)}>
            <ChevronUp aria-hidden />
            <span className="sr-only">Previous in {label}</span>
          </Button>
          <Button variant="outline" size="icon-lg" className="rounded-full" disabled={!canScroll.down} onClick={() => step(1)}>
            <ChevronDown aria-hidden />
            <span className="sr-only">Next in {label}</span>
          </Button>
        </div>
      )}
    </div>
  )
}
