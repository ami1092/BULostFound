import type { ReactNode } from "react"
import { CornerDownRight, MessageCircleQuestion } from "lucide-react"

import type { InfoRequest } from "@/lib/items"
import { formatDate } from "@/lib/utils"

/** An admin's question about a post with the reply under it. `children` replaces "No reply yet". */
export function QuestionThread({
  request,
  own = false,
  children,
}: {
  request: InfoRequest
  /** The person looking is the one who was asked. */
  own?: boolean
  children?: ReactNode
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-white text-sm">
      <div className="flex gap-2.5 p-3">
        <MessageCircleQuestion className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">Admin asked, {formatDate(request.created_at)}</p>
          <p className="mt-0.5 font-medium break-words">{request.message}</p>
        </div>
      </div>
      <div className="border-t border-border bg-bing-tint/60 p-3">
        {request.response ? (
          <div className="flex gap-2.5">
            <CornerDownRight className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">
                {own ? "You replied" : "Student replied"}
                {request.responded_at && `, ${formatDate(request.responded_at)}`}
              </p>
              <p className="mt-0.5 break-words">{request.response}</p>
            </div>
          </div>
        ) : (
          (children ?? <p className="text-muted-foreground">No reply yet</p>)
        )}
      </div>
    </div>
  )
}
