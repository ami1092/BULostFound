import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { Plus } from "lucide-react"

import { FilterChip } from "@/components/FilterChip"
import { PageHero } from "@/components/PageHero"
import { EmptyState, PreviewNotice } from "@/components/PageStates"
import { PostForm } from "@/components/PostForm"
import { Button, buttonVariants } from "@/components/ui/button"
import { FEATURES } from "@/lib/features"
import { createItem, uploadItemImage, type CreatedItem, type PostType } from "@/lib/items"
import { cn } from "@/lib/utils"

export function PostItemPage() {
  const [params, setParams] = useSearchParams()
  const typeParam = params.get("type")
  const postType: PostType | null = typeParam === "lost" || typeParam === "found" ? typeParam : null
  const [posted, setPosted] = useState<CreatedItem | null>(null)

  const choose = (type: PostType) => setParams({ type }, { replace: true })

  return (
    <>
      <PageHero title="Post an item">Lost something, or found something on campus? Share the details here.</PageHero>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {posted ? (
          <div role="status">
            <EmptyState title="Item posted">
              <p>
                <span className="font-medium text-foreground">{posted.item_name}</span> is now listed as item #{posted.id}.
                {FEATURES.activity && " Any matches or questions will show up in your activity."}
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
                <Link to={`/?post=${posted.id}`} className={cn(buttonVariants(), "h-11 px-5 text-base")}>
                  View my post
                </Link>
                <Button variant="outline" className="h-11 gap-2 px-5" onClick={() => setPosted(null)}>
                  <Plus aria-hidden />
                  Post another
                </Button>
              </div>
            </EmptyState>
          </div>
        ) : (
          <>
            <div role="group" aria-labelledby="post-type-label" className="mb-8">
              <p id="post-type-label" className="mb-1.5 text-sm font-semibold text-bing-deep">
                What happened?
              </p>
              <div className="flex flex-wrap gap-2">
                <FilterChip active={postType === "lost"} onClick={() => choose("lost")}>
                  I lost something
                </FilterChip>
                <FilterChip active={postType === "found"} onClick={() => choose("found")}>
                  I found something
                </FilterChip>
              </div>
            </div>
            {postType === "lost" && !FEATURES.lostPosts && (
              <PreviewNotice>Lost items can&apos;t be posted yet. You can look at the form, but not send it.</PreviewNotice>
            )}
            {postType && (
              <PostForm
                postType={postType}
                disabled={postType === "lost" && !FEATURES.lostPosts}
                submitLabel={postType === "lost" ? "Post lost item" : "Post found item"}
                onSubmit={async (fields, imageFile) => {
                  // The photo goes to the photo bucket first; the post then saves its URL
                  const image_url = imageFile ? await uploadItemImage(imageFile) : ""
                  setPosted(await createItem({ ...fields, post_type: postType, image_url }))
                  window.scrollTo({ top: 0 })
                }}
              />
            )}
          </>
        )}
      </main>
    </>
  )
}
