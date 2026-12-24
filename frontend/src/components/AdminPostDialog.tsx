import { useState } from "react"
import { Link } from "react-router-dom"
import { GitCompareArrows, MessageCircleQuestion, Trash2 } from "lucide-react"

import { StatusBadge } from "@/components/PostBadges"
import { DIALOG_ACTIONS, DialogSection, PostDialog, TextForm } from "@/components/PostDialog"
import { QuestionThread } from "@/components/QuestionThread"
import { Button, buttonVariants } from "@/components/ui/button"
import { requestInfo } from "@/lib/admin"
import { FEATURES } from "@/lib/features"
import { cn } from "@/lib/utils"
import { deleteItem, matchingPath, type Item } from "@/lib/items"

type Props = {
  item: Item | null
  onClose: () => void
  onChanged: () => Promise<void>
  /** Opened from the Matching page, where sample posts can be tried out. */
  onMatching?: boolean
}

/** Post details with the admin actions. Opening it does not change the post's status. */
export function AdminPostDialog({ item, onClose, onChanged, onMatching }: Props) {
  return (
    <PostDialog item={item} onClose={onClose} badges={item?.status && <StatusBadge status={item.status} />}>
      {item && <AdminActions item={item} onClose={onClose} onChanged={onChanged} onMatching={onMatching} />}
    </PostDialog>
  )
}

function AdminActions({ item, onClose, onChanged, onMatching = false }: Props & { item: Item }) {
  const [form, setForm] = useState<"info" | "delete" | null>(null)
  const sample = !!item.sample
  const canTry = sample && onMatching
  const canAsk = FEATURES.adminQuestions ? !sample && !!item.user_id : canTry
  const canDelete = FEATURES.deletePosts ? !sample : canTry
  const path = matchingPath(item)

  return (
    <>
      {item.info_requests.length > 0 && (
        <DialogSection title="Questions and replies">
          {item.info_requests.map((r) => (
            <QuestionThread key={r.id} request={r} />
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
        <div className={cn(DIALOG_ACTIONS, "space-y-3")}>
          <div className="flex flex-wrap gap-2">
            {!onMatching &&
              !item.resolved_at &&
              (path ? (
                <Link to={path} className={buttonVariants({ size: "lg" })}>
                  <GitCompareArrows aria-hidden />
                  Open in Matching
                </Link>
              ) : (
                <Button size="lg" disabled>
                  <GitCompareArrows aria-hidden />
                  Open in Matching
                </Button>
              ))}
            {!item.resolved_at && (
              <Button variant="outline" size="lg" disabled={!canAsk} onClick={() => setForm("info")}>
                <MessageCircleQuestion aria-hidden />
                Request more info
              </Button>
            )}
            <Button variant="destructive" size="lg" disabled={!canDelete} onClick={() => setForm("delete")}>
              <Trash2 aria-hidden />
              Delete
            </Button>
          </div>
          {!sample && !(FEATURES.adminQuestions && FEATURES.deletePosts) && (
            <p className="text-muted-foreground">Some actions aren&apos;t available yet.</p>
          )}
        </div>
      )}
    </>
  )
}
