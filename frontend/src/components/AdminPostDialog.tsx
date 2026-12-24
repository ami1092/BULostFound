import { useState } from "react"
import { Link } from "react-router-dom"
import { Check, GitCompareArrows, MessageCircleQuestion, Trash2 } from "lucide-react"

import { ActionError } from "@/components/PageStates"
import { StatusBadge } from "@/components/PostBadges"
import { DialogSection, PostDialog, TextForm } from "@/components/PostDialog"
import { Button, buttonVariants } from "@/components/ui/button"
import { markReviewed, requestInfo } from "@/lib/admin"
import { useAction } from "@/lib/hooks"
import { deleteItem, POST_STATUS_META, type Item } from "@/lib/items"
import { formatDate } from "@/lib/utils"

type Props = {
  item: Item | null
  /** Sample posts can be looked at but not changed. */
  sample: boolean
  onClose: () => void
  onChanged: () => Promise<void>
}

/** Post details with the admin actions. Opening it does not change the post's status. */
export function AdminPostDialog({ item, sample, onClose, onChanged }: Props) {
  return (
    <PostDialog item={item} onClose={onClose} badges={item?.status && <StatusBadge status={item.status} />}>
      {item && <AdminActions item={item} sample={sample} onClose={onClose} onChanged={onChanged} />}
    </PostDialog>
  )
}

function AdminActions({ item, sample, onClose, onChanged }: Props & { item: Item }) {
  const [form, setForm] = useState<"info" | "delete" | null>(null)
  const { busy, error, run } = useAction()

  return (
    <>
      {item.info_requests.length > 0 && (
        <DialogSection title="Questions and replies">
          {item.info_requests.map((r) => (
            <div key={r.id} className="space-y-1 rounded-xl border border-border p-4">
              <p className="font-medium break-words">{r.message}</p>
              {r.response ? (
                <p className="break-words">{r.response}</p>
              ) : (
                <p className="text-muted-foreground">No reply yet</p>
              )}
              <p className="text-xs text-muted-foreground">
                Asked {formatDate(r.created_at)}
                {r.responded_at && `, answered ${formatDate(r.responded_at)}`}
              </p>
            </div>
          ))}
        </DialogSection>
      )}

      {form === "info" ? (
        <TextForm
          key="info"
          label="What do you need to know?"
          submitLabel="Send question"
          maxLength={500}
          onCancel={() => setForm(null)}
          onSubmit={async (text) => {
            await requestInfo(item.id, text)
            setForm(null)
            await onChanged()
          }}
        />
      ) : form === "delete" ? (
        <TextForm
          key="delete"
          label="Why are you deleting this post? The student will see this reason."
          submitLabel="Delete post"
          maxLength={500}
          destructive
          onCancel={() => setForm(null)}
          onSubmit={async (reason) => {
            await deleteItem(item.id, reason)
            onClose()
            await onChanged()
          }}
        />
      ) : (
        <div className="space-y-3 border-t border-border pt-4">
          <ActionError message={error} />
          <div className="flex flex-wrap gap-2">
            {item.status && POST_STATUS_META[item.status].urgent && (
              <Button
                size="lg"
                disabled={sample || busy}
                onClick={async () => {
                  if (await run(() => markReviewed(item.id))) await onChanged()
                }}
              >
                <Check aria-hidden />
                Mark reviewed
              </Button>
            )}
            {item.post_type === "lost" && !item.resolved_at && (
              <Link to={`/admin/matching?item=${item.id}`} className={buttonVariants({ variant: "outline", size: "lg" })}>
                <GitCompareArrows aria-hidden />
                Find matches
              </Link>
            )}
            {!item.resolved_at && (
              <Button variant="outline" size="lg" disabled={sample || !item.user_id} onClick={() => setForm("info")}>
                <MessageCircleQuestion aria-hidden />
                Request more info
              </Button>
            )}
            <Button variant="destructive" size="lg" disabled={sample} onClick={() => setForm("delete")}>
              <Trash2 aria-hidden />
              Delete
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
