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
      <DialogContent className="max-h-[90dvh] gap-0 overflow-y-auto p-0 sm:max-w-lg">
        {item && (
          <>
            <ItemImage src={item.image_url} alt={item.item_name} />
            {/* key resets half-typed text when a different post is opened */}
            <div key={item.id} className="min-w-0 space-y-5 p-5 sm:p-6">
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
              <dl className="grid gap-3 rounded-xl bg-bing-tint p-4 text-sm">
                <Detail label={locationLabel(item.post_type)}>{item.found_location}</Detail>
                <Detail label="Posted">
                  {formatDate(item.created_at)}
                  {item.updated_at && ` (edited ${formatDate(item.updated_at)})`}
                </Detail>
                {item.poster_email !== undefined && (
                  <Detail label="Posted by">{item.poster_email ?? "Unknown account"}</Detail>
                )}
                <Detail label="Reference">Item #{item.id}</Detail>
              </dl>
              {children}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-semibold text-bing-deep">{label}</dt>
      <dd className="break-words text-foreground">{children}</dd>
    </div>
  )
}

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
