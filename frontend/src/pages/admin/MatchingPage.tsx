import { useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Check, Mail, X } from "lucide-react"

import { FilterChip } from "@/components/FilterChip"
import { ItemImage } from "@/components/ItemImage"
import { PageHero } from "@/components/PageHero"
import { ActionError, EmptyState, LoadError, LoadingGrid, SampleNotice } from "@/components/PageStates"
import { CategoryBadge, StatusBadge } from "@/components/PostBadges"
import { SearchInput } from "@/components/SearchInput"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { createMatches, fetchMatches, updateMatch, type Match } from "@/lib/admin"
import { useAction, useResource } from "@/lib/hooks"
import { fetchAllItems, ITEM_TYPE_META, locationLabel, matchesSearch, type Item } from "@/lib/items"
import { cn, formatDate } from "@/lib/utils"

export function MatchingPage() {
  const posts = useResource(fetchAllItems)
  const matches = useResource(fetchMatches)
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState("")

  const sample = posts.data?.source === "mock"
  const open = (posts.data?.items ?? []).filter((i) => !i.resolved_at)
  const lostItems = open.filter((i) => i.post_type === "lost")
  const selected = lostItems.find((i) => i.id === Number(params.get("item"))) ?? null
  // Sample posts have no matches to load
  const matchList = matches.data ?? (sample ? [] : null)
  const error = posts.error ?? (sample ? null : matches.error)

  const reload = async () => {
    await Promise.all([posts.reload(), matches.reload()])
  }

  return (
    <>
      <PageHero title="Matching">Pick a lost item, then choose the found items that could be the same thing.</PageHero>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {sample && <SampleNotice onRetry={reload} />}
        {error ? (
          <LoadError message={error} onRetry={reload} />
        ) : !posts.data || !matchList ? (
          <LoadingGrid />
        ) : lostItems.length === 0 ? (
          <EmptyState title="No open lost items">There&apos;s nothing to match right now.</EmptyState>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[20rem_minmax(0,1fr)]">
            <section aria-label="Lost items" className="space-y-3">
              <h2 className="text-lg font-semibold text-bing-deep">Lost items</h2>
              <SearchInput value={query} onChange={setQuery} label="Search lost items" />
              <ul className="max-h-72 space-y-2 overflow-y-auto p-1 lg:max-h-[70dvh]">
                {lostItems
                  .filter((i) => matchesSearch(i, query))
                  .map((i) => (
                    <li key={i.id}>
                      <button
                        type="button"
                        aria-pressed={selected?.id === i.id}
                        onClick={() => setParams({ item: String(i.id) }, { replace: true })}
                        className={cn(
                          "w-full cursor-pointer space-y-1.5 rounded-xl border p-3 text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                          selected?.id === i.id ? "border-primary bg-bing-tint" : "border-border hover:border-primary/40",
                        )}
                      >
                        <span className="block font-medium break-words">{i.item_name}</span>
                        <span className="flex flex-wrap gap-1.5">
                          <CategoryBadge type={i.item_type} />
                          {i.status && <StatusBadge status={i.status} />}
                        </span>
                      </button>
                    </li>
                  ))}
              </ul>
            </section>

            {selected ? (
              // key clears the ticked boxes when another lost item is picked
              <MatchWorkspace
                key={selected.id}
                lost={selected}
                foundItems={open.filter((i) => i.post_type === "found")}
                allItems={posts.data.items}
                matches={matchList}
                sample={sample}
                onChanged={reload}
              />
            ) : (
              <EmptyState title="Pick a lost item to start" />
            )}
          </div>
        )}
      </main>
    </>
  )
}

function MatchWorkspace({
  lost,
  foundItems,
  allItems,
  matches,
  sample,
  onChanged,
}: {
  lost: Item
  foundItems: Item[]
  allItems: Item[]
  matches: Match[]
  sample: boolean
  onChanged: () => Promise<void>
}) {
  const [checked, setChecked] = useState<number[]>([])
  const [query, setQuery] = useState("")
  const [sameCategory, setSameCategory] = useState(true)
  const { busy, error, run } = useAction()

  const current = matches.filter((m) => m.lost_item_id === lost.id)
  const confirmed = current.some((m) => m.status === "confirmed")
  // Leave out found items already linked to this one or confirmed as someone else's
  const unavailable = new Set(
    matches.filter((m) => m.lost_item_id === lost.id || m.status === "confirmed").map((m) => m.found_item_id),
  )
  const available = foundItems.filter((i) => !unavailable.has(i.id))
  const candidates = available.filter(
    (i) => (!sameCategory || i.item_type === lost.item_type) && matchesSearch(i, query),
  )
  const picked = checked.filter((id) => available.some((i) => i.id === id))

  async function act(action: () => Promise<unknown>) {
    const ok = await run(action)
    await onChanged()
    return ok
  }

  return (
    <div className="min-w-0 space-y-8">
      <section aria-label="Selected lost item" className="rounded-2xl border border-border bg-bing-tint p-4 sm:p-5">
        <PostSummary item={lost} />
      </section>

      <ActionError message={error} />

      {current.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-bing-deep">{confirmed ? "Confirmed match" : "Possible matches"}</h2>
          {!confirmed && current.length > 1 && (
            <p className="text-sm text-muted-foreground">Confirming one rules out the others.</p>
          )}
          <ul className="space-y-3">
            {current.map((match) => {
              const found = allItems.find((i) => i.id === match.found_item_id)
              return (
                <li key={match.id} className="space-y-4 rounded-2xl border border-border p-4 sm:p-5">
                  {found && <PostSummary item={found} />}
                  <div className="flex flex-wrap items-center gap-2">
                    {match.contact_shared_at ? (
                      <Badge variant="outline">In contact since {formatDate(match.contact_shared_at)}</Badge>
                    ) : (
                      <Button variant="outline" size="lg" disabled={busy} onClick={() => act(() => updateMatch(match.id, "contact"))}>
                        <Mail aria-hidden />
                        Put in contact
                      </Button>
                    )}
                    {match.status === "possible" && (
                      <Button size="lg" disabled={busy} onClick={() => act(() => updateMatch(match.id, "confirm"))}>
                        <Check aria-hidden />
                        Confirm match
                      </Button>
                    )}
                    <Button variant="destructive" size="lg" disabled={busy} onClick={() => act(() => updateMatch(match.id, "reject"))}>
                      <X aria-hidden />
                      {match.status === "confirmed" ? "Undo match" : "Not a match"}
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {!confirmed && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-bing-deep">Found items to compare</h2>
          <SearchInput value={query} onChange={setQuery} label="Search found items" />
          <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
            <FilterChip active={sameCategory} onClick={() => setSameCategory(true)}>
              {ITEM_TYPE_META[lost.item_type].label} only
            </FilterChip>
            <FilterChip active={!sameCategory} onClick={() => setSameCategory(false)}>
              All categories
            </FilterChip>
          </div>
          {candidates.length > 0 ? (
            <ul className="space-y-3">
              {candidates.map((item) => (
                <li key={item.id}>
                  <label
                    className={cn(
                      "flex cursor-pointer items-start gap-4 rounded-2xl border p-4 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                      picked.includes(item.id) ? "border-primary bg-bing-tint" : "border-border hover:border-primary/40",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="mt-1 size-5 shrink-0 accent-primary"
                      aria-label={item.item_name}
                      checked={picked.includes(item.id)}
                      onChange={(e) =>
                        setChecked(e.target.checked ? [...picked, item.id] : picked.filter((id) => id !== item.id))
                      }
                    />
                    <PostSummary item={item} />
                  </label>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">No found items to compare{sameCategory && " in this category"}.</p>
          )}
          <div className="sticky bottom-0 flex justify-end border-t border-border bg-white py-3">
            <Button
              className="h-11 px-5"
              disabled={sample || busy || picked.length === 0}
              onClick={async () => {
                if (await act(() => createMatches(lost.id, picked))) setChecked([])
              }}
            >
              {picked.length > 1 ? `Add ${picked.length} possible matches` : "Add possible match"}
            </Button>
          </div>
        </section>
      )}
    </div>
  )
}

function PostSummary({ item }: { item: Item }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:gap-4">
      {item.image_url && <ItemImage src={item.image_url} alt="" className="shrink-0 rounded-lg sm:w-32" />}
      <div className="min-w-0 space-y-1.5 text-sm">
        <CategoryBadge type={item.item_type} />
        <p className="text-base font-semibold break-words">{item.item_name}</p>
        <p className="break-words">{item.item_description}</p>
        <p className="break-words">
          {locationLabel(item.post_type)}: {item.found_location}
        </p>
        {item.info_requests
          .filter((r) => r.response)
          .map((r) => (
            <p key={r.id} className="break-words">
              Asked “{r.message}” Replied “{r.response}”
            </p>
          ))}
        <p className="break-words text-muted-foreground">
          Posted {formatDate(item.created_at)} by {item.poster_email ?? "an unknown account"}
        </p>
      </div>
    </div>
  )
}
