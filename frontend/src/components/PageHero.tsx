import type { ReactNode } from "react"

import { DotPattern } from "@/components/ui/dot-pattern"

/** The green heading band at the top of every signed-in page. */
export function PageHero({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className="relative isolate overflow-hidden bg-bing-green text-white">
      <DotPattern
        className="-z-10 text-white/15 [mask-image:linear-gradient(to_right,transparent,white_30%,white_70%,transparent)]"
        width={22}
        height={22}
      />
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        {children && <div className="mt-2 max-w-xl text-white/85">{children}</div>}
      </div>
    </section>
  )
}
