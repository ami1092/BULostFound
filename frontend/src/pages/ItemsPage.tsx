import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Hash, Info, LogOut, MapPin, Plus, RefreshCw, Search, SearchX } from "lucide-react"

import { Baxter } from "@/components/Baxter"
import { BrandMark } from "@/components/BrandMark"
import { ItemImage } from "@/components/ItemImage"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { BlurFade } from "@/components/ui/blur-fade"
import { Button, buttonVariants } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DotPattern } from "@/components/ui/dot-pattern"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { authErrorPath, useAuth } from "@/lib/auth"
import { ApiAuthError, fetchItems, ITEM_TYPE_META, ITEM_TYPES, type Item, type ItemType } from "@/lib/items"
import { cn } from "@/lib/utils"

type LoadState =
  | { status: "loading" }
  | { status: "ready"; items: Item[]; source: "api" | "mock" }

export function ItemsPage() {
  const { session, signOut } = useAuth()
  const navigate = useNavigate()
  const [load, setLoad] = useState<LoadState>({ status: "loading" })
  const [query, setQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState<ItemType | "all">("all")
  const [selected, setSelected] = useState<Item | null>(null)

  const token = session?.access_token
  const email = session?.user.email ?? ""

  const loadItems = useCallback(async () => {
    if (!token) return
    setLoad({ status: "loading" })
    try {
      const result = await fetchItems(token)
      setLoad({ status: "ready", ...result })
    } catch (err) {
      if (err instanceof ApiAuthError) {
        navigate(authErrorPath(err.reason, err.message), { replace: true, state: { email } })
        return
      }
      throw err
    }
  }, [token, navigate, email])

  useEffect(() => {
    void loadItems()
  }, [loadItems])

  const items = useMemo(() => (load.status === "ready" ? load.items : []), [load])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter((item) => {
      if (typeFilter !== "all" && item.item_type !== typeFilter) return false
      if (!q) return true
      return [item.item_name, item.item_description, item.found_location].some((f) => f.toLowerCase().includes(q))
    })
  }, [items, query, typeFilter])

  const counts = useMemo(() => {
    const c: Partial<Record<ItemType, number>> = {}
    for (const item of items) c[item.item_type] = (c[item.item_type] ?? 0) + 1
    return c
  }, [items])

  async function handleSignOut() {
    await signOut()
    navigate("/login", { replace: true })
  }

  function clearFilters() {
    setQuery("")
    setTypeFilter("all")
  }

  return (
    <div className="min-h-dvh bg-white">
      <a
        href="#items"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-primary focus:ring-2 focus:ring-ring"
      >
        Skip to items
      </a>

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <BrandMark />
          <div className="flex items-center gap-3">
            <span className="hidden max-w-56 truncate text-sm text-muted-foreground md:inline" title={email}>
              {email}
            </span>
            <Link to="/post" className={cn(buttonVariants(), "h-10 gap-2 px-3")}>
              <Plus aria-hidden />
              <span>Post an item</span>
            </Link>
            <Button variant="outline" onClick={handleSignOut} className="h-10 gap-2 px-3">
              <LogOut aria-hidden />
              <span>Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero / search */}
      <section className="relative isolate overflow-hidden bg-bing-green text-white">
        <DotPattern
          className="-z-10 text-white/15 [mask-image:linear-gradient(to_right,transparent,white_30%,white_70%,transparent)]"
          width={22}
          height={22}
        />
        <div className="mx-auto flex max-w-6xl items-end justify-between gap-6 px-4 pt-8 pb-8 sm:px-6 sm:pt-10">
          <div className="max-w-xl flex-1">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Lost items on campus</h1>
            <p className="mt-2 text-white/85">
              {load.status === "loading"
                ? "Fetching the latest finds…"
                : `${items.length} item${items.length === 1 ? "" : "s"} turned in across Binghamton.`}
            </p>
            <label htmlFor="item-search" className="sr-only">
              Search lost items
            </label>
            <div className="relative mt-6">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="item-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, description or location"
                className="h-12 rounded-xl border-white/30 bg-white pl-11 text-base text-foreground shadow-sm"
              />
            </div>
          </div>
          <Baxter alt="" className="hidden w-36 shrink-0 shadow-xl ring-4 ring-white/25 md:block lg:w-44" />
        </div>
      </section>

      <main id="items" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-6 outline-none sm:px-6 sm:py-8">
        {/* Type filters */}
        <div role="group" aria-label="Filter by item type" className="-mx-1 flex flex-wrap gap-2 px-1">
          <FilterChip active={typeFilter === "all"} onClick={() => setTypeFilter("all")}>
            All
            <span className="tabular-nums opacity-70">{items.length}</span>
          </FilterChip>
          {ITEM_TYPES.filter((t) => counts[t]).map((t) => {
            const { label, icon: Icon } = ITEM_TYPE_META[t]
            return (
              <FilterChip key={t} active={typeFilter === t} onClick={() => setTypeFilter(t)}>
                <Icon className="size-4" aria-hidden />
                {label}
                <span className="tabular-nums opacity-70">{counts[t]}</span>
              </FilterChip>
            )
          })}
        </div>

        {load.status === "ready" && load.source === "mock" && (
          <Alert className="mt-6 border-primary/25 bg-bing-tint text-bing-deep">
            <Info aria-hidden />
            <AlertTitle>Showing sample data</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-2 text-bing-deep/85">
              The backend couldn&apos;t be reached, so these are example items.
              <Button variant="link" className="h-auto gap-1 p-0 text-primary" onClick={() => void loadItems()}>
                <RefreshCw aria-hidden /> Retry
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <div aria-live="polite" className="sr-only">
          {load.status === "ready" ? `${visible.length} items shown` : "Loading items"}
        </div>

        {load.status === "loading" ? (
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-hidden>
            {Array.from({ length: 8 }, (_, i) => (
              <li key={i} className="overflow-hidden rounded-2xl border border-border">
                <Skeleton className="aspect-[3/2] w-full rounded-none" />
                <div className="space-y-2.5 p-4">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-full" />
                </div>
              </li>
            ))}
          </ul>
        ) : visible.length === 0 ? (
          <EmptyState hasItems={items.length > 0} onClear={clearFilters} />
        ) : (
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visible.map((item, i) => (
              <li key={item.id}>
                <BlurFade delay={Math.min(i, 12) * 0.04} className="h-full">
                  <ItemCard item={item} onOpen={() => setSelected(item)} />
                </BlurFade>
              </li>
            ))}
          </ul>
        )}
      </main>

      <ItemDialog item={selected} onClose={() => setSelected(null)} />
    </div>
  )
}

function FilterChip({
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

function ItemCard({ item, onOpen }: { item: Item; onOpen: () => void }) {
  const meta = ITEM_TYPE_META[item.item_type] ?? ITEM_TYPE_META.other
  const Icon = meta.icon
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-border bg-card text-left shadow-xs transition-[box-shadow,border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <ItemImage src={item.image_url} alt={item.item_name} type={item.item_type} />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <Badge variant="secondary" className="gap-1">
          <Icon aria-hidden />
          {meta.label}
        </Badge>
        <h2 className="font-semibold leading-snug text-foreground group-hover:text-primary">{item.item_name}</h2>
        <p className="line-clamp-2 text-sm text-muted-foreground">{item.item_description}</p>
        <p className="mt-auto flex items-start gap-1.5 pt-1 text-sm font-medium text-bing-deep">
          <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          {item.found_location}
        </p>
      </div>
    </button>
  )
}

function ItemDialog({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const meta = item ? (ITEM_TYPE_META[item.item_type] ?? ITEM_TYPE_META.other) : null
  const Icon = meta?.icon
  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-lg">
        {item && meta && Icon && (
          <>
            <ItemImage src={item.image_url} alt={item.item_name} type={item.item_type} />
            <div className="space-y-4 p-5 sm:p-6">
              <DialogHeader className="gap-2">
                <Badge variant="secondary" className="gap-1">
                  <Icon aria-hidden />
                  {meta.label}
                </Badge>
                <DialogTitle className="text-xl font-bold text-bing-deep">{item.item_name}</DialogTitle>
                <DialogDescription className="text-base text-foreground/80">{item.item_description}</DialogDescription>
              </DialogHeader>
              <dl className="grid gap-3 rounded-xl bg-bing-tint p-4 text-sm">
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  <div>
                    <dt className="font-semibold text-bing-deep">Found at</dt>
                    <dd className="text-foreground">{item.found_location}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Hash className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  <div>
                    <dt className="font-semibold text-bing-deep">Reference</dt>
                    <dd className="text-foreground tabular-nums">Item #{item.id}</dd>
                  </div>
                </div>
              </dl>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function EmptyState({ hasItems, onClear }: { hasItems: boolean; onClear: () => void }) {
  return (
    <div className="mx-auto mt-10 flex max-w-md flex-col items-center text-center">
      <Baxter alt="" className="w-24" />
      <h2 className="mt-4 flex items-center gap-2 text-lg font-semibold text-bing-deep">
        <SearchX className="size-5" aria-hidden />
        {hasItems ? "No items match your search" : "Nothing has been turned in yet"}
      </h2>
      <p className="mt-1 text-muted-foreground">
        {hasItems ? "Try a different word or clear the filters." : "Check back soon — Baxter is keeping watch."}
      </p>
      {hasItems && (
        <Button variant="outline" className="mt-5 h-10" onClick={onClear}>
          Clear search and filters
        </Button>
      )}
    </div>
  )
}
