import { useState } from "react"

import { AccessRequestList } from "@/components/AccessRequestList"
import { AdminPostDialog } from "@/components/AdminPostDialog"
import { PageHero } from "@/components/PageHero"
import { EmptyState, LoadError, LoadingGrid, SampleNotice } from "@/components/PageStates"
import { PostGrid } from "@/components/PostCard"
import { Badge } from "@/components/ui/badge"
import { fetchAccessRequests } from "@/lib/admin"
import { useResource } from "@/lib/hooks"
import { fetchAllItems, type Item } from "@/lib/items"

const typeBadge = (item: Item) => <Badge variant="outline">{item.post_type === "lost" ? "Lost" : "Found"}</Badge>

export function NeedsActionPage() {
  const posts = useResource(fetchAllItems)
  const access = useResource(fetchAccessRequests)
  const [selectedId, setSelectedId] = useState<number | null>(null)

  const items = posts.data?.items ?? []
  const sample = posts.data?.source === "mock"
  const updated = items.filter((i) => i.status === "updated")
  const fresh = items.filter((i) => i.status === "new")
  const requests = access.data ?? []
  const loaded = posts.data && access.data

  return (
    <>
      <PageHero title="Needs action">New posts, updates from students and requests for admin access.</PageHero>
      <main className="mx-auto max-w-6xl space-y-10 px-4 py-6 sm:px-6 sm:py-8">
        {sample && <SampleNotice onRetry={posts.reload} />}
        {posts.error && <LoadError message={posts.error} onRetry={posts.reload} />}
        {!posts.data && !posts.error && <LoadingGrid />}
        {loaded && !updated.length && !fresh.length && !requests.length && (
          <EmptyState title="All caught up">Nothing needs your attention right now.</EmptyState>
        )}

        {access.error && !sample && (
          <section>
            <h2 className="text-lg font-semibold text-bing-deep">Admin access requests</h2>
            <LoadError message={access.error} onRetry={access.reload} />
          </section>
        )}
        {requests.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-bing-deep">Admin access requests ({requests.length})</h2>
            <AccessRequestList requests={requests} onChanged={access.reload} />
          </section>
        )}
        {updated.length > 0 && (
          <section>
            <h2 className="text-lg font-semibold text-bing-deep">Updated by students ({updated.length})</h2>
            <PostGrid items={updated} onOpen={(i) => setSelectedId(i.id)} badges={typeBadge} />
          </section>
        )}
        {fresh.length > 0 && (
          <section>
            <h2 className="text-lg font-semibold text-bing-deep">New posts ({fresh.length})</h2>
            <PostGrid items={fresh} onOpen={(i) => setSelectedId(i.id)} badges={typeBadge} />
          </section>
        )}
      </main>
      <AdminPostDialog
        item={items.find((i) => i.id === selectedId) ?? null}
        sample={sample}
        onClose={() => setSelectedId(null)}
        onChanged={posts.reload}
      />
    </>
  )
}
