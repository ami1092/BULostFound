import { useNavigate, useParams } from "react-router-dom"

import { PageHero } from "@/components/PageHero"
import { EmptyState, LoadError, LoadingGrid, SampleNotice } from "@/components/PageStates"
import { PostForm } from "@/components/PostForm"
import { FEATURES } from "@/lib/features"
import { useResource } from "@/lib/hooks"
import { fetchMyItems, updateItem, uploadItemImage } from "@/lib/items"

export function EditPostPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data, error, reload } = useResource(fetchMyItems)
  const item = data?.items.find((i) => i.id === id)

  return (
    <>
      <PageHero title="Edit post">
        {item && `This is a ${item.post_type} item. To change that, delete this post and make a new one.`}
      </PageHero>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {error ? (
          <LoadError message={error} onRetry={reload} />
        ) : !data ? (
          <LoadingGrid />
        ) : data.source === "mock" ? (
          <SampleNotice onRetry={reload} />
        ) : !FEATURES.editPosts || item?.sample ? (
          <EmptyState title="Posts can't be edited yet" />
        ) : !item ? (
          <EmptyState title="Post not found" />
        ) : item.locked || item.resolved_at ? (
          <EmptyState title="This post can't be edited">
            {item.resolved_at ? "It has been marked as resolved." : "Posts are locked while they have a match."}
          </EmptyState>
        ) : (
          <PostForm
            postType={item.post_type}
            initial={item}
            submitLabel="Save changes"
            onSubmit={async (fields, imageFile) => {
              // Only a newly chosen photo is uploaded; otherwise the post keeps its current one
              const image_url = imageFile ? await uploadItemImage(imageFile) : undefined
              await updateItem(item.id, { ...fields, image_url })
              navigate(`/?post=${item.id}`)
            }}
          />
        )}
      </main>
    </>
  )
}
