import { Badge } from "@/components/ui/badge"
import { ITEM_TYPE_META, POST_STATUS_META, type ItemType, type PostStatus } from "@/lib/items"

export function CategoryBadge({ type }: { type: ItemType }) {
  const { label, icon: Icon } = ITEM_TYPE_META[type] ?? ITEM_TYPE_META.other
  return (
    <Badge variant="secondary">
      <Icon aria-hidden />
      {label}
    </Badge>
  )
}

export function StatusBadge({ status }: { status: PostStatus }) {
  const { label, urgent } = POST_STATUS_META[status]
  return <Badge variant={urgent ? "default" : "outline"}>{label}</Badge>
}
