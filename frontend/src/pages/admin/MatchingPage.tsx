import { useEffect, useRef, useState, type ReactNode } from "react"
import { useSearchParams } from "react-router-dom"
import { Check, ChevronDown, Link2, Mail, Maximize2, SearchX, Undo2, X } from "lucide-react"

import { AdminPostDialog } from "@/components/AdminPostDialog"
import { FilterChip } from "@/components/FilterChip"
import { ItemImage } from "@/components/ItemImage"
import { PageHero } from "@/components/PageHero"
import { ActionError, EmptyState, LoadError, LoadingGrid, PreviewNotice, SampleNotice } from "@/components/PageStates"
import { CategoryBadge, StatusBadge } from "@/components/PostBadges"
import { PostFacts } from "@/components/PostFacts"
import { QuestionThread } from "@/components/QuestionThread"
import { SearchInput } from "@/components/SearchInput"
import { VerticalCarousel } from "@/components/VerticalCarousel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { createMatches, fetchMatches, setNoMatch, updateMatch, type Match } from "@/lib/admin"
import { FEATURES } from "@/lib/features"
import { useAction, useResource } from "@/lib/hooks"
import { fetchAllItemsOrSamples, ITEM_TYPE_META, matchesSearch, type Item, type PostStatus } from "@/lib/items"
import { cn, formatDate } from "@/lib/utils"

/** Both sides are the same height on large screens, and each scrolls on its own. */
const PANEL =
  "flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-muted p-4 lg:h-[46rem] lg:max-h-[calc(100dvh-7rem)]"

/** Order of the lost items: updated posts, then new ones. The ones we're waiting on go last. */
const STATUS_ORDER: PostStatus[] = ["updated", "new", "possible", "no_match", "waiting", "matched", "resolved"]

type Tab = "open" | "none" | "matched"

const fetchPosts = () => fetchAllItemsOrSamples(FEATURES.matching)

const rank = (lost: Item) => STATUS_ORDER.indexOf(lost.status ?? "new")

export function MatchingPage() {
  const posts = useResource(fetchPosts)
  const matches = useResource(fetchMatches)
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState("")
  const [tab, setTab] = useState<Tab | null>(null)
  const [openPostId, setOpenPostId] = useState<number | null>(null)
  const dismiss = useAction()

  const sample = posts.data?.source === "mock"
  const items = posts.data?.items ?? []
  const lostItems = items.filter((i) => i.post_type === "lost" && !i.resolved_at)
  // Sample posts have no matches to load
  const matchList = matches.data ?? (sample ? [] : null)
  // ?found=id comes from a found post: show the lost items it could be, or the one it is already linked to
  const found = items.find((i) => i.id === Number(params.get("found")) && i.post_type === "found" && !i.resolved_at)
  const foundMatch = found && matchList?.find((m) => m.found_item_id === found.id)
  const focus = found && !foundMatch ? found : null
  const listed = focus ? lostItems.filter((i) => i.item_type === focus.item_type) : lostItems
  const confirmed = new Set(matchList?.filter((m) => m.status === "confirmed").map((m) => m.lost_item_id))
  const tabOf = (i: Item): Tab => (confirmed.has(i.id) ? "matched" : i.no_match_at ? "none" : "open")
  const inTab = (t: Tab) => listed.filter((i) => tabOf(i) === t)
  const tabs = {
    open: inTab("open").sort((a, b) => rank(a) - rank(b) || b.id - a.id),
    none: inTab("none"),
    matched: inTab("matched"),
  }
  const selectedId = Number(params.get("item")) || foundMatch?.lost_item_id
  const selected = lostItems.find((i) => i.id === selectedId) ?? null
  // Until a tab is picked, open the one that holds the selected item
  const activeTab = tab ?? (selected ? tabOf(selected) : "open")
  const lostResults = tabs[activeTab].filter((i) => matchesSearch(i, query))
  const error = posts.error ?? (sample ? null : matches.error)

  const reload = async () => {
    await Promise.all([posts.reload(), matches.reload()])
  }
  const select = (id: number | null) =>
    setParams({ ...(id && { item: String(id) }), ...(focus && { found: String(focus.id) }) }, { replace: true })
  const openTab = (next: Tab) => {
    setTab(next)
    select(null)
  }

  return (
    <>
      <PageHero title="Matching">Pick a lost item, then compare it with the found items that could be the same thing.</PageHero>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {!FEATURES.matching && (
          <PreviewNotice>These are example items. You can try every button, but nothing is saved and refreshing the page resets it.</PreviewNotice>
        )}
        {sample && <SampleNotice onRetry={reload} />}
        {error ? (
          <LoadError message={error} onRetry={reload} />
        ) : !posts.data || !matchList ? (
          <LoadingGrid />
        ) : lostItems.length === 0 ? (
          <EmptyState title="No open lost items">There&apos;s nothing to match right now.</EmptyState>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[24rem_minmax(0,1fr)]">
            <section aria-label="Lost items" className={cn(PANEL, "max-h-[65dvh]")}>
              <h2 className="text-lg font-semibold text-bing-deep">Lost items</h2>
              <SearchInput value={query} onChange={setQuery} label="Search lost items" />
              <div role="group" aria-label="Lost items to show" className="flex flex-wrap gap-1.5 [&>button]:px-3">
                {(
                  [
                    ["open", "To match"],
                    ["none", "No matches"],
                    ["matched", "Matched"],
                  ] as const
                ).map(([t, label]) => (
                  <FilterChip key={t} active={activeTab === t} onClick={() => openTab(t)}>
                    {label}
                    <span className="tabular-nums opacity-70">{tabs[t].length}</span>
                  </FilterChip>
                ))}
              </div>
              {focus && (
                <div className="space-y-2 rounded-xl border border-border bg-white p-3 text-sm">
                  <p className="break-words">
                    Showing lost items in {ITEM_TYPE_META[focus.item_type].label} that could be the found item{" "}
                    <b>“{focus.item_name}”</b>.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => setParams({}, { replace: true })}>
                      Show all lost items
                    </Button>
                    {!focus.no_match_at && (
                      <Button
                        variant="outline"
                        disabled={sample || dismiss.busy}
                        onClick={async () => {
                          if (!(await dismiss.run(() => setNoMatch(focus.id, true)))) return
                          setParams({}, { replace: true })
                          await reload()
                        }}
                      >
                        None of these match
                      </Button>
                    )}
                  </div>
                  <ActionError message={dismiss.error} />
                </div>
              )}
              {lostResults.length > 0 ? (
                <VerticalCarousel label="lost items" className="flex-1">
                  {lostResults.map((i) => (
                    <LostCard
                      key={i.id}
                      item={i}
                      expanded={i.id === selected?.id}
                      onExpand={() => setOpenPostId(i.id)}
                      onToggle={() => select(i.id === selected?.id ? null : i.id)}
                    />
                  ))}
                </VerticalCarousel>
              ) : (
                <p className="text-muted-foreground">
                  {query.trim()
                    ? "No lost items match your search."
                    : activeTab === "open"
                      ? focus
                        ? "No lost items to check in this category."
                        : "Every lost item has been checked."
                      : activeTab === "matched"
                        ? "Lost items with a confirmed match show up here."
                        : "Lost items you mark as having no matches are kept here."}
                </p>
              )}
            </section>

            <section aria-label="Found items" className={cn(PANEL, "max-h-[85dvh]")}>
              {selected ? (
                // key clears the selected cards and search when another lost item is picked
                <FoundPanel
                  key={`${selected.id}-${focus?.id}`}
                  lost={selected}
                  focusId={focus?.id}
                  onExpand={setOpenPostId}
                  setAside={tabOf(selected) === "none"}
                  items={items}
                  matches={matchList}
                  sample={sample}
                  onChanged={reload}
                  onSetAside={() => openTab("open")}
                  onMoved={() => setTab(null)}
                />
              ) : (
                <p className="m-auto max-w-xs py-10 text-center text-muted-foreground">
                  Pick a lost item and the found items that could match it will show up here.
                </p>
              )}
            </section>
          </div>
        )}
      </main>
      <AdminPostDialog
        onMatching
        item={items.find((i) => i.id === openPostId) ?? null}
        onClose={() => setOpenPostId(null)}
        onChanged={reload}
      />
    </>
  )
}

/** Opens the full post in the popup. Sits on top of the card's picture. */
function ExpandButton({ item, iconOnly = false, onClick }: { item: Item; iconOnly?: boolean; onClick: () => void }) {
  return (
    <Button
      variant="outline"
      size={iconOnly ? "icon" : "default"}
      title="Expand"
      className="absolute top-4 left-4 bg-white/90"
      onClick={onClick}
    >
      <Maximize2 aria-hidden />
      <span className={cn(iconOnly && "sr-only")}>Expand</span>
      <span className="sr-only"> {item.item_name}</span>
    </Button>
  )
}

/** A lost item in the list. Closed cards are all the same height. The picked one opens in place to show everything about it. */
function LostCard({
  item,
  expanded,
  onExpand,
  onToggle,
}: {
  item: Item
  expanded: boolean
  onExpand: () => void
  onToggle: () => void
}) {
  const ref = useRef<HTMLLIElement>(null)

  // Opening a card can push part of it out of the list, so bring it back into view
  useEffect(() => {
    const card = ref.current
    const list = card?.parentElement
    if (!expanded || !card || !list) return
    const c = card.getBoundingClientRect()
    const l = list.getBoundingClientRect()
    if (c.top < l.top || c.bottom > l.bottom) list.scrollBy({ top: c.top - l.top })
  }, [expanded])

  return (
    <li
      ref={ref}
      className={cn(
        "relative rounded-2xl border bg-white p-2 transition-[border-color,box-shadow] has-[[aria-expanded]:focus-visible]:ring-3 has-[[aria-expanded]:focus-visible]:ring-ring/50 has-[[aria-expanded]:focus-visible]:ring-inset",
        expanded ? "border-primary shadow-sm" : "border-border hover:border-primary/40",
      )}
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={onToggle}
        className={cn("flex w-full cursor-pointer gap-3 text-left outline-none", expanded && "flex-col")}
      >
        <ItemImage
          src={item.image_url}
          alt=""
          className={cn("shrink-0 rounded-xl", !expanded && "aspect-square w-20")}
        />
        <span className={cn("flex min-w-0 flex-1 items-start gap-2", expanded ? "px-2" : "py-1")}>
          <span className="min-w-0 flex-1 space-y-1.5">
            <span className={cn("flex gap-1.5", expanded ? "flex-wrap" : "h-5 overflow-hidden")}>
              {expanded && <CategoryBadge type={item.item_type} />}
              {/* "New found item" says why it is new again, so it replaces "New" */}
              {item.status && !(item.new_found && item.status === "new") && <StatusBadge status={item.status} />}
              {item.new_found && <Badge>New found item</Badge>}
            </span>
            <span className={cn("text-base leading-snug font-semibold", expanded ? "block break-words" : "line-clamp-1 break-all")}>
              {item.item_name}
            </span>
            {!expanded && (
              <span className="line-clamp-1 text-sm break-all text-muted-foreground">
                {ITEM_TYPE_META[item.item_type].label}, {item.found_location}
              </span>
            )}
          </span>
          <ChevronDown
            className={cn("mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")}
            aria-hidden
          />
        </span>
      </button>
      {expanded && <ExpandButton item={item} onClick={onExpand} />}
      {expanded && (
        <div className="animate-in space-y-3 px-2 pt-2 pb-2 text-sm duration-200 fade-in-0">
          <p className="break-words">{item.item_description}</p>
          <PostFacts item={item} poster />
          {item.info_requests.map((r) => (
            <QuestionThread key={r.id} request={r} />
          ))}
        </div>
      )}
    </li>
  )
}

/** The found side: items already linked to the lost item come first, then others to compare. */
function FoundPanel({
  lost,
  focusId,
  onExpand,
  setAside,
  items,
  matches,
  sample,
  onChanged,
  onSetAside,
  onMoved,
}: {
  lost: Item
  /** The found item the admin came here from. It starts out selected and listed first. */
  focusId?: number
  onExpand: (id: number) => void
  setAside: boolean
  items: Item[]
  matches: Match[]
  sample: boolean
  onChanged: () => Promise<void>
  onSetAside: () => void
  /** The item may now belong in the other tab, so show the tab that has it. */
  onMoved: () => void
}) {
  const [checked, setChecked] = useState<number[]>(focusId ? [focusId] : [])
  const [query, setQuery] = useState("")
  const [sameCategory, setSameCategory] = useState(true)
  const { busy, error, run } = useAction()

  const category = ITEM_TYPE_META[lost.item_type].label
  const current = matches.filter((m) => m.lost_item_id === lost.id)
  const confirmed = current.some((m) => m.status === "confirmed")
  // Leave out found items already linked to this one or confirmed as someone else's
  const unavailable = new Set(
    matches.filter((m) => m.lost_item_id === lost.id || m.status === "confirmed").map((m) => m.found_item_id),
  )
  const available = confirmed
    ? []
    : items.filter((i) => i.post_type === "found" && !i.resolved_at && !unavailable.has(i.id))
  const candidates = available
    .filter((i) => (!sameCategory || i.item_type === lost.item_type) && matchesSearch(i, query))
    .sort((a, b) => Number(b.id === focusId) - Number(a.id === focusId))
  // Items stay selected while a search or category hides them
  const picked = checked.filter((id) => available.some((i) => i.id === id))
  const cards = [
    ...current.map((match) => ({ match, found: items.find((i) => i.id === match.found_item_id) })),
    ...candidates.map((found) => ({ match: undefined, found })),
  ]
  const disabled = sample || busy

  async function act(action: () => Promise<unknown>) {
    const ok = await run(action)
    onMoved()
    await onChanged()
    return ok
  }

  return (
    <>
      <h2 className="text-lg font-semibold break-words text-bing-deep">
        {confirmed ? "Confirmed match for" : "Possible matches for"} “{lost.item_name}”
      </h2>
      {!confirmed && (
        <>
          <SearchInput value={query} onChange={setQuery} label="Search found items" />
          <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
            <FilterChip active={sameCategory} onClick={() => setSameCategory(true)}>
              {category} only
            </FilterChip>
            <FilterChip active={!sameCategory} onClick={() => setSameCategory(false)}>
              All categories
            </FilterChip>
          </div>
        </>
      )}
      <ActionError message={error} />
      {!confirmed && current.length > 1 && (
        <p className="text-sm text-muted-foreground">Confirming one match rules out the others.</p>
      )}

      {cards.length > 0 ? (
        <VerticalCarousel label="found items" className="flex-1">
          {cards.map(
            ({ match, found }) =>
              found && (
                <FoundCard
                  key={found.id}
                  item={found}
                  match={match}
                  onExpand={() => onExpand(found.id)}
                  checked={picked.includes(found.id)}
                  onCheck={(on) => setChecked(on ? [...picked, found.id] : picked.filter((id) => id !== found.id))}
                >
                  {match && (
                    <>
                      <Button variant="destructive" size="lg" disabled={disabled} onClick={() => act(() => updateMatch(match.id, "reject"))}>
                        <X aria-hidden />
                        {match.status === "confirmed" ? "Undo match" : "Not a match"}
                      </Button>
                      {!match.contact_shared_at && (
                        <Button variant="outline" size="lg" disabled={disabled} onClick={() => act(() => updateMatch(match.id, "contact"))}>
                          <Mail aria-hidden />
                          Put in contact
                        </Button>
                      )}
                      {match.status === "possible" && (
                        <Button size="lg" disabled={disabled} onClick={() => act(() => updateMatch(match.id, "confirm"))}>
                          <Check aria-hidden />
                          Confirm match
                        </Button>
                      )}
                    </>
                  )}
                </FoundCard>
              ),
          )}
        </VerticalCarousel>
      ) : (
        <p className="flex-1 text-muted-foreground">
          {query.trim() ? "No found items match your search" : "No found items to compare"}
          {sameCategory && " in this category"}.
        </p>
      )}

      {!confirmed && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <p className="min-w-0 flex-1 basis-52 text-sm text-muted-foreground">
            {current.length > 0
              ? "Click any other found items that could be it."
              : setAside
                ? `Marked as “No matches” on ${formatDate(lost.no_match_at!)}. It comes back when another item is found in ${category}.`
                : "Click the found items that could be it, or set this item aside until another one is found."}
          </p>
          {/* Items with a possible match need a decision on it first */}
          {current.length > 0 ? null : setAside ? (
            <Button
              variant="outline"
              size="lg"
              disabled={disabled}
              onClick={async () => {
                if (!(await run(() => setNoMatch(lost.id, false)))) return
                onMoved()
                await onChanged()
              }}
            >
              <Undo2 aria-hidden />
              Move back to To match
            </Button>
          ) : (
            <Button
              variant="outline"
              size="lg"
              disabled={disabled || picked.length > 0}
              onClick={async () => {
                // Close the item before reloading, so a quick next pick isn't closed instead
                if (!(await run(() => setNoMatch(lost.id, true)))) return
                onSetAside()
                await onChanged()
              }}
            >
              <SearchX aria-hidden />
              No matches
            </Button>
          )}
          <Button
            size="lg"
            disabled={disabled || picked.length === 0}
            onClick={async () => {
              if (await act(() => createMatches(lost.id, picked))) setChecked([])
            }}
          >
            <Link2 aria-hidden />
            {picked.length > 1 ? `Add ${picked.length} possible matches` : "Add possible match"}
          </Button>
        </div>
      )}
    </>
  )
}

/**
 * Picture beside the details. Cards are the same height until selected, then show their full text.
 * Possible matches have action buttons (`children`), the others can be selected.
 */
function FoundCard({
  item,
  match,
  onExpand,
  checked,
  onCheck,
  children,
}: {
  item: Item
  match?: Match
  onExpand: () => void
  checked: boolean
  onCheck: (checked: boolean) => void
  children: ReactNode
}) {
  // Clicking anywhere on the card selects it
  const Details = match ? "div" : "label"
  const open = checked || !!match
  return (
    <li
      aria-label={item.item_name}
      className={cn(
        "@container relative rounded-2xl border p-2 transition-colors has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50 has-[input:focus-visible]:ring-inset",
        match ? "border-primary bg-white" : checked ? "border-primary bg-bing-tint ring-1 ring-primary" : "border-border bg-white hover:border-primary/40",
      )}
    >
      <Details className={cn("relative block", !match && "cursor-pointer")}>
        <div className="flex flex-col gap-3 sm:flex-row">
          {/* Beside the text, the picture is as tall as the text */}
          <div className="relative shrink-0 sm:min-h-32 sm:w-44">
            <ItemImage
              src={item.image_url}
              alt=""
              className={cn("rounded-xl sm:absolute sm:inset-0 sm:aspect-auto sm:h-full", !item.image_url && "aspect-[4/1]")}
            />
          </div>
          <div className="min-w-0 flex-1 space-y-2 px-2 sm:px-0 sm:py-1 sm:pr-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <CategoryBadge type={item.item_type} />
              {match && <Badge>{match.status === "confirmed" ? "Confirmed" : "Possible match"}</Badge>}
              {match?.contact_shared_at && <Badge variant="outline">In contact since {formatDate(match.contact_shared_at)}</Badge>}
              {!match && (
                <>
                  {checked && (
                    <Badge>
                      <Check aria-hidden />
                      Selected
                    </Badge>
                  )}
                  {/* Not shown, but lets keyboards and screen readers select the card */}
                  <input
                    type="checkbox"
                    className="sr-only"
                    aria-label={item.item_name}
                    checked={checked}
                    onChange={(e) => onCheck(e.target.checked)}
                  />
                </>
              )}
            </div>
            <h3 className={cn("text-base leading-snug font-semibold", open ? "break-words" : "line-clamp-1 break-all")}>{item.item_name}</h3>
            <p className={cn("text-sm break-words", !open && "line-clamp-3")}>{item.item_description}</p>
          </div>
        </div>
        {/* One line across the card, or a short list when the card is narrow */}
        <PostFacts
          item={item}
          poster
          oneLine={!open}
          className="mt-3 border-t border-border px-2 pt-2.5 pb-1 @[34rem]:flex @[34rem]:gap-5 @[34rem]:space-y-0 @[34rem]:[&>li]:shrink-0 @[34rem]:[&>li:first-child]:min-w-0 @[34rem]:[&>li:first-child]:flex-1"
        />
      </Details>
      <ExpandButton item={item} iconOnly onClick={onExpand} />
      {open && item.info_requests.length > 0 && (
        <div className="mt-3 space-y-2">
          {item.info_requests.map((r) => (
            <QuestionThread key={r.id} request={r} />
          ))}
        </div>
      )}
      {match && (
        <div className="mt-2 flex flex-wrap gap-2 border-t border-border px-2 pt-2 pb-0.5 sm:justify-end">{children}</div>
      )}
    </li>
  )
}
