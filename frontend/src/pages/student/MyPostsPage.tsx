import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { CircleCheck, Pencil, Plus, Trash2 } from "lucide-react"

import { PostTypeTabs } from "@/components/FilterChip"
import { ItemImage } from "@/components/ItemImage"
import { PageHero } from "@/components/PageHero"
import { ActionError, EmptyState, LoadError, LoadingGrid, SampleNotice } from "@/components/PageStates"
import { CategoryBadge } from "@/components/PostBadges"
import { PostGrid } from "@/components/PostCard"
import { DialogSection, PostDialog, TextForm } from "@/components/PostDialog"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { useAction, useResource } from "@/lib/hooks"
import {
  countByType,
  deleteItem,
  fetchMyItems,
  locationLabel,
  replyToInfoRequest,
  resolveItem,
  type Item,
  type PostType,
  type StudentMatch,
} from "@/lib/items"
import { cn, formatDate } from "@/lib/utils"

/** What the poster should notice about their post. */
function PostNotices({ item }: { item: Item }) {
  if (item.resolved_at) return <Badge variant="outline">Resolved</Badge>
  const matches = item.matches ?? []
  return (
    <>
      {item.info_requests.some((r) => !r.response) && <Badge>Question from an admin</Badge>}
      {matches.some((m) => m.status === "confirmed") ? (
        <Badge>Match confirmed</Badge>
      ) : (
        matches.length > 0 && <Badge>Possible match</Badge>
      )}
    </>
  )
}

export function MyPostsPage() {
  const { data, error, reload } = useResource(fetchMyItems)
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState<PostType | null>(null)

  const items = data?.items ?? []
  // The open post lives in the URL so the activity page can link straight to it
  const selected = items.find((i) => i.id === Number(params.get("post"))) ?? null
  const counts = countByType(items)
  const activeTab = tab ?? selected?.post_type ?? (counts.lost === 0 && counts.found > 0 ? "found" : "lost")
  const visible = items.filter((i) => i.post_type === activeTab)
  const close = () => setParams({}, { replace: true })

  return (
    <>
      <PageHero title="My posts">Everything you&apos;ve lost or found. Only you and the admins can see these.</PageHero>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {data?.source === "mock" && <SampleNotice onRetry={reload} />}
        {error ? (
          <LoadError message={error} onRetry={reload} />
        ) : !data ? (
          <LoadingGrid />
        ) : (
          <>
            <PostTypeTabs value={activeTab} counts={counts} onChange={setTab} />
            {visible.length > 0 ? (
              <PostGrid
                items={visible}
                onOpen={(item) => setParams({ post: String(item.id) }, { replace: true })}
                badges={(item) => <PostNotices item={item} />}
              />
            ) : (
              <EmptyState title={activeTab === "lost" ? "No lost items posted" : "No found items posted"}>
                <Link to={`/post?type=${activeTab}`} className={cn(buttonVariants(), "mt-4 h-11 gap-2 px-5")}>
                  <Plus aria-hidden />
                  {activeTab === "lost" ? "Post something you lost" : "Post something you found"}
                </Link>
              </EmptyState>
            )}
          </>
        )}
      </main>

      <PostDialog item={selected} onClose={close} badges={selected && <PostNotices item={selected} />}>
        {selected && (
          <>
            {(selected.matches ?? []).length > 0 && (
              <DialogSection title={selected.matches!.length === 1 ? "Match" : "Matches"}>
                {selected.matches!.map((match) => (
                  <MatchCard key={match.id} match={match} ownType={selected.post_type} />
                ))}
              </DialogSection>
            )}
            {selected.info_requests.length > 0 && (
              <DialogSection title="Questions from admins">
                {selected.info_requests.map((r) => (
                  <div key={r.id} className="space-y-2 rounded-xl border border-border p-4">
                    <p className="font-medium break-words">{r.message}</p>
                    {r.response ? (
                      <p className="break-words text-muted-foreground">You replied: {r.response}</p>
                    ) : (
                      !selected.resolved_at && (
                        <TextForm
                          label="Your reply"
                          submitLabel="Send reply"
                          maxLength={1000}
                          onSubmit={async (text) => {
                            await replyToInfoRequest(r.id, text)
                            await reload()
                          }}
                        />
                      )
                    )}
                  </div>
                ))}
              </DialogSection>
            )}
            <PostActions item={selected} sample={data?.source === "mock"} onChanged={reload} onDeleted={close} />
          </>
        )}
      </PostDialog>
    </>
  )
}

function MatchCard({ match, ownType }: { match: StudentMatch; ownType: PostType }) {
  const otherType = ownType === "lost" ? "found" : "lost"
  return (
    <div className="space-y-2 rounded-xl border border-primary/30 p-4">
      <div className="flex flex-wrap gap-1.5">
        <Badge>{match.status === "confirmed" ? "Confirmed" : "Possible match"}</Badge>
        <CategoryBadge type={match.item_type} />
      </div>
      {match.contact_shared && (
        <>
          {match.image_url && <ItemImage src={match.image_url} alt={match.item_name ?? "Matched item"} className="rounded-lg" />}
          <p className="font-semibold break-words">{match.item_name}</p>
          <p className="break-words">{match.item_description}</p>
        </>
      )}
      {match.location && (
        <p className="break-words">
          {locationLabel(otherType)}: {match.location}
        </p>
      )}
      <p className="text-muted-foreground">Posted {formatDate(match.posted_at)}</p>
      {match.contact_shared ? (
        <p className="break-words">
          Contact {otherType === "found" ? "the person who found it" : "the person looking for it"}:{" "}
          {match.email ? (
            <a href={`mailto:${match.email}`} className="font-medium text-primary underline underline-offset-4">
              {match.email}
            </a>
          ) : (
            "their account no longer exists"
          )}
        </p>
      ) : (
        <p className="text-muted-foreground">An admin is checking this match and will put you in contact if it looks right.</p>
      )}
    </div>
  )
}

function PostActions({
  item,
  sample,
  onChanged,
  onDeleted,
}: {
  item: Item
  sample: boolean
  onChanged: () => Promise<void>
  onDeleted: () => void
}) {
  const [confirming, setConfirming] = useState<"resolve" | "delete" | null>(null)
  const { busy, error, run } = useAction()

  if (confirming) {
    const deleting = confirming === "delete"
    return (
      <div className="space-y-3 rounded-xl border border-border p-4">
        <p className="font-medium">
          {deleting ? "Delete this post? You can't undo this." : "Mark this post as resolved? You can't undo this."}
        </p>
        <ActionError message={error} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="lg" onClick={() => setConfirming(null)}>
            Cancel
          </Button>
          <Button
            variant={deleting ? "destructive" : "default"}
            size="lg"
            disabled={busy}
            onClick={async () => {
              if (!(await run(() => (deleting ? deleteItem(item.id) : resolveItem(item.id))))) return
              setConfirming(null)
              if (deleting) onDeleted()
              await onChanged()
            }}
          >
            {deleting ? "Delete post" : "Mark resolved"}
          </Button>
        </div>
      </div>
    )
  }

  const canEdit = !sample && !item.locked && !item.resolved_at
  return (
    <div className="space-y-2 border-t border-border pt-4">
      <div className="flex flex-wrap gap-2">
        {canEdit ? (
          <Link to={`/posts/${item.id}/edit`} className={buttonVariants({ variant: "outline", size: "lg" })}>
            <Pencil aria-hidden />
            Edit
          </Link>
        ) : (
          <Button variant="outline" size="lg" disabled>
            <Pencil aria-hidden />
            Edit
          </Button>
        )}
        {!item.resolved_at && (
          <Button variant="outline" size="lg" disabled={sample} onClick={() => setConfirming("resolve")}>
            <CircleCheck aria-hidden />
            Mark resolved
          </Button>
        )}
        <Button variant="destructive" size="lg" disabled={sample} onClick={() => setConfirming("delete")}>
          <Trash2 aria-hidden />
          Delete
        </Button>
      </div>
      {item.locked && !item.resolved_at && (
        <p className="text-muted-foreground">Editing is locked while this post has a match.</p>
      )}
    </div>
  )
}
