import { useState } from "react"
import { useSearchParams } from "react-router-dom"

import { AdminPostDialog } from "@/components/AdminPostDialog"
import { FilterChip, PostTypeTabs } from "@/components/FilterChip"
import { PageHero } from "@/components/PageHero"
import { EmptyState, LoadError, LoadingGrid, PreviewNotice, SampleNotice } from "@/components/PageStates"
import { StatusBadge } from "@/components/PostBadges"
import { PostGrid } from "@/components/PostCard"
import { SearchInput } from "@/components/SearchInput"
import { Button } from "@/components/ui/button"
import { FEATURES } from "@/lib/features"
import { useResource } from "@/lib/hooks"
import {
  countByType,
  fetchAllItems,
  ITEM_TYPE_META,
  ITEM_TYPES,
  matchesSearch,
  POST_STATUS_META,
  type ItemType,
  type PostStatus,
  type PostType,
} from "@/lib/items"

const SELECT_CLASS =
  "h-11 rounded-xl border disabled:opacity-50 border-input bg-white px-3 text-sm focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"

export function AllPostsPage() {
  const { data, error, reload } = useResource(fetchAllItems)
  const [params] = useSearchParams()
  const [postType, setPostType] = useState<PostType>(params.get("type") === "found" ? "found" : "lost")
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState<ItemType | "all">("all")
  const [status, setStatus] = useState<PostStatus | "all">("all")
  const [oldestFirst, setOldestFirst] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null)

  const items = data?.items ?? []
  const ofType = items.filter((i) => i.post_type === postType)
  const visible = ofType.filter(
    (i) =>
      (category === "all" || i.item_type === category) &&
      (status === "all" || i.status === status) &&
      matchesSearch(i, query),
  )
  // The backend sends newest first. Ids follow posting order, even for posts made before dates were recorded.
  if (oldestFirst) visible.reverse()

  function clearFilters() {
    setQuery("")
    setCategory("all")
    setStatus("all")
  }

  return (
    <>
      <PageHero title="Posts">Every lost and found post on campus.</PageHero>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {data?.source === "mock" && <SampleNotice onRetry={reload} />}
        {error ? (
          <LoadError message={error} onRetry={reload} />
        ) : !data ? (
          <LoadingGrid />
        ) : (
          <>
            <PostTypeTabs
              value={postType}
              counts={countByType(items)}
              onChange={(type) => {
                setPostType(type)
                setCategory("all")
              }}
            />
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
              <SearchInput value={query} onChange={setQuery} label="Search name, description, location or email" />
              <select
                aria-label="Status"
                className={SELECT_CLASS}
                value={status}
                disabled={!FEATURES.postStatus}
                onChange={(e) => setStatus(e.target.value as PostStatus | "all")}
              >
                <option value="all">Any status</option>
                {(Object.keys(POST_STATUS_META) as PostStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {POST_STATUS_META[s].label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Order"
                className={SELECT_CLASS}
                value={oldestFirst ? "oldest" : "newest"}
                onChange={(e) => setOldestFirst(e.target.value === "oldest")}
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </div>
            <div role="group" aria-label="Category" className="mt-4 flex flex-wrap gap-2">
              <FilterChip active={category === "all"} onClick={() => setCategory("all")}>
                All
              </FilterChip>
              {ITEM_TYPES.map((t) => {
                const { label, icon: Icon } = ITEM_TYPE_META[t]
                return (
                  <FilterChip key={t} active={category === t} onClick={() => setCategory(t)}>
                    <Icon className="size-4" aria-hidden />
                    {label}
                  </FilterChip>
                )
              })}
            </div>
            <p aria-live="polite" className="sr-only">
              {visible.length} posts shown
            </p>
            {postType === "lost" && !FEATURES.lostPosts && data.source === "api" && (
              <div className="mt-6">
                <PreviewNotice>Students can&apos;t post lost items yet, so these are examples.</PreviewNotice>
              </div>
            )}
            {visible.length > 0 ? (
              <PostGrid
                items={visible}
                onOpen={(i) => setSelectedId(i.id)}
                badges={(i) => i.status && <StatusBadge status={i.status} />}
              />
            ) : ofType.length > 0 ? (
              <EmptyState title="No posts match your filters">
                <Button variant="outline" className="mt-4 h-10" onClick={clearFilters}>
                  Clear search and filters
                </Button>
              </EmptyState>
            ) : (
              <EmptyState title={`No ${postType} items posted yet`} />
            )}
          </>
        )}
      </main>
      <AdminPostDialog
        item={items.find((i) => i.id === selectedId) ?? null}
        onClose={() => setSelectedId(null)}
        onChanged={reload}
      />
    </>
  )
}
