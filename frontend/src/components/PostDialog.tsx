import { useId, useState, type ReactNode } from "react"
import { LoaderCircle } from "lucide-react"

import { ItemImage } from "@/components/ItemImage"
import { ActionError } from "@/components/PageStates"
import { CategoryBadge } from "@/components/PostBadges"
import { Textarea } from "@/components/Textarea"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useAction } from "@/lib/hooks"
import { locationLabel, type Item } from "@/lib/items"
import { formatDate } from "@/lib/utils"

/** Full details of a post, with room for badges and actions that depend on who is looking. */
export function PostDialog({
  item,
  onClose,
  badges,
  children,
}: {
  item: Item | null
  onClose: () => void
  badges?: ReactNode
  children?: ReactNode
}) {
  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && onClose()}>
      {/* No visible scrollbar. The inner box can still scroll, for long posts and small screens */}
      <DialogContent className="gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-xl [&>[data-slot=dialog-close]]:bg-white/90">
        {item && (
          <div className="no-scrollbar max-h-[90dvh] min-w-0 overflow-y-auto overscroll-contain">
            {/* Shaped like a photo, but never so tall that it pushes everything else off a small screen */}
            <ItemImage src={item.image_url} alt={item.item_name} className="max-h-[40dvh]" />
            {/* key resets half-typed text when a different post is opened */}
            <div key={item.id} className="min-w-0 space-y-4 p-5">
              <DialogHeader>
                <div className="flex flex-wrap gap-1.5">
                  <CategoryBadge type={item.item_type} />
                  {badges}
                </div>
                <DialogTitle className="text-xl leading-snug font-bold break-words text-bing-deep">{item.item_name}</DialogTitle>
                <DialogDescription className="text-base break-words text-foreground/80">
                  {item.item_description}
                </DialogDescription>
              </DialogHeader>
              <dl className="grid gap-x-4 gap-y-3 rounded-xl sm:grid-cols-2 bg-bing-tint p-4 text-sm">
                <Detail label={locationLabel(item.post_type)}>{item.found_location}</Detail>
                {item.created_at && (
                  <Detail label="Posted">
                    {formatDate(item.created_at)}
                    {item.updated_at && ` (edited ${formatDate(item.updated_at)})`}
                  </Detail>
                )}
                {item.poster_email !== undefined && (
                  <Detail label="Posted by">{item.poster_email ?? "Unknown account"}</Detail>
                )}
                <Detail label="Reference">{item.sample ? "Example item" : `Item #${item.id}`}</Detail>
              </dl>
              {children}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="font-semibold text-bing-deep">{label}</dt>
      <dd className="break-words text-foreground">{children}</dd>
    </div>
  )
}

/** Keeps the buttons in view at the bottom of the popup while the rest scrolls. */
export const DIALOG_ACTIONS = "sticky bottom-0 -mx-5 -mb-5 border-t border-border bg-white px-5 py-4"

export function DialogSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-bing-deep">{title}</h3>
      {children}
    </section>
  )
}

/** One text box and a submit button, used for questions, replies and deletion reasons. */
export function TextForm({
  label,
  submitLabel,
  maxLength,
  destructive = false,
  onSubmit,
  onCancel,
}: {
  label: string
  submitLabel: string
  maxLength: number
  destructive?: boolean
  onSubmit: (text: string) => Promise<unknown>
  onCancel?: () => void
}) {
  const id = useId()
  const [text, setText] = useState("")
  const { busy, error, run } = useAction()

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault()
        void run(() => onSubmit(text.trim()))
      }}
    >
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <Textarea id={id} rows={3} maxLength={maxLength} value={text} onChange={(e) => setText(e.target.value)} required />
      <ActionError message={error} />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="outline" size="lg" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="lg" variant={destructive ? "destructive" : "default"} disabled={busy || !text.trim()}>
          {busy && <LoaderCircle className="animate-spin" aria-hidden />}
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
