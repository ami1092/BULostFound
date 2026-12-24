import type { ReactNode } from "react"
import { Link } from "react-router-dom"

import { PageHero } from "@/components/PageHero"
import { LoadError, PreviewNotice, SampleNotice } from "@/components/PageStates"
import { StatusBadge } from "@/components/PostBadges"
import { buttonVariants } from "@/components/ui/button"
import { fetchAccessRequests } from "@/lib/admin"
import { FEATURES } from "@/lib/features"
import { useResource } from "@/lib/hooks"
import { fetchAllItemsOrSamples, type PostStatus } from "@/lib/items"
import { cn } from "@/lib/utils"

const STATUS_HELP: [PostStatus, string][] = [
  ["new", "No admin has done anything with it yet, or a new found item in its category has come in."],
  ["updated", "The student edited the post or answered your question. It clears once you act on the post."],
  ["possible", "An admin linked a lost and a found item that might be the same. It needs a decision."],
  ["waiting", "You asked the student a question and they haven't answered."],
  ["no_match", "An admin checked and nothing matches. A lost item comes back when something in its category is found."],
  ["matched", "An admin confirmed the match and both people have each other's email."],
  ["resolved", "The student marked the post as finished."],
]

const fetchPosts = () => fetchAllItemsOrSamples(FEATURES.postStatus)

/** What needs an admin's attention, and how to use the admin pages. */
export function HomePage() {
  const posts = useResource(fetchPosts)
  const access = useResource(fetchAccessRequests)

  const sample = posts.data?.source === "mock"
  const items = posts.data?.items
  const lost = items?.filter((i) => i.post_type === "lost")
  const updatedLost = lost?.filter((i) => i.status === "updated").length ?? 0
  const updatedFound = (items?.filter((i) => i.status === "updated").length ?? 0) - updatedLost
  const accessError = sample ? null : access.error

  return (
    <>
      <PageHero title="Home">See what needs your attention and how everything works.</PageHero>
      <main className="mx-auto max-w-6xl space-y-10 px-4 py-6 sm:px-6 sm:py-8">
        <section aria-labelledby="attention">
          {!FEATURES.postStatus && (
            <PreviewNotice>These numbers come from the example posts, because the backend can&apos;t track this yet.</PreviewNotice>
          )}
          {sample && <SampleNotice onRetry={posts.reload} />}
          <h2 id="attention" className="text-lg font-semibold text-bing-deep">
            Needs action
          </h2>
          {posts.error && <LoadError message={posts.error} onRetry={posts.reload} />}
          {accessError && <LoadError message={accessError} onRetry={access.reload} />}
          <ul className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Count to="/admin/matching" label="New lost items" value={lost?.filter((i) => i.status === "new").length}>
              Look for a match
            </Count>
            <Count
              to={updatedLost || !updatedFound ? "/admin/matching" : "/admin/posts?type=found"}
              label="Updated by students"
              value={items && updatedLost + updatedFound}
            >
              {updatedFound ? `${updatedLost} lost, ${updatedFound} found` : "Read the changes or reply"}
            </Count>
            <Count to="/admin/matching" label="Possible matches" value={lost?.filter((i) => i.status === "possible").length}>
              Confirm or rule out
            </Count>
            <Count to="/admin/access" label="Admin requests" value={access.data?.length}>
              Approve or deny
            </Count>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-bing-deep">How to use this site</h2>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Guide title="Match a lost item" to="/admin/matching" action="Open Matching" className="lg:row-span-3">
              <ol className="list-decimal space-y-2 pl-5 marker:font-semibold marker:text-primary">
                <li>
                  Pick a lost item to see its details. <b>Expand</b> opens the full post, where you can ask the student a question
                  or delete it.
                </li>
                <li>Found items in the same category appear beside it. Switch to All categories to see the rest.</li>
                <li>
                  Click every found item that could be it, then <b>Add possible match</b>. Both students are told only the
                  category and date, and the person who lost it also sees where it was found.
                </li>
                <li>
                  Not sure? Use <b>Put in contact</b> to share both full posts and emails, so the students can work it out.
                </li>
                <li>
                  Use <b>Confirm match</b> when it&apos;s the right item. This also shares emails and rules out the other
                  possible matches. The item moves to the Matched tab. Use <b>Not a match</b> when it isn&apos;t.
                </li>
                <li>
                  If nothing fits, choose <b>No matches</b>. The item comes back when something in its category is found.
                </li>
              </ol>
              <p>Students can&apos;t edit a post while it has a possible or confirmed match.</p>
            </Guide>
            <Guide title="Find, question or delete a post" to="/admin/posts" action="Open Posts">
              <p>
                Posts has every lost and found post, with search and filters. Open one and choose <b>Request more info</b> to
                ask the student a question. If you <b>Delete</b> a post you must give a reason, which the student sees.
              </p>
            </Guide>
            <Guide title="Add another admin" to="/admin/access" action="Open Admin access">
              <p>
                Approve a student&apos;s request, or add someone by their Binghamton email. They need to have signed in here at
                least once.
              </p>
            </Guide>
            <Guide title="See the student side">
              <p>
                <b>View as student</b> at the top switches to the student pages, where you can post your own items. Anything you
                post there is real. <b>Back to admin view</b> returns you here.
              </p>
            </Guide>
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-bing-deep">What each status means</h2>
          <dl className="mt-4 divide-y divide-border rounded-2xl border border-border px-5">
            {STATUS_HELP.map(([status, help]) => (
              <div key={status} className="grid gap-x-6 gap-y-1.5 py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:items-center">
                <dt>
                  <StatusBadge status={status} />
                </dt>
                <dd className="text-sm">{help}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
    </>
  )
}

/** One number that links to where it can be dealt with. No value means it hasn't loaded. */
function Count({ to, label, value, children }: { to: string; label: string; value?: number; children: ReactNode }) {
  return (
    <li>
      <Link
        to={to}
        className="flex h-full flex-col rounded-2xl border border-border bg-white p-4 transition-colors hover:border-primary/40 hover:bg-bing-tint focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:p-5"
      >
        <span className={cn("text-4xl font-bold", value ? "text-primary" : "text-muted-foreground")}>
          {value ?? "–"}
        </span>
        <span className="mt-2 font-semibold text-bing-deep">{label}</span>
        <span className="text-sm text-muted-foreground">{children}</span>
      </Link>
    </li>
  )
}

function Guide({
  title,
  to,
  action,
  className,
  children,
}: {
  title: string
  to?: string
  action?: string
  className?: string
  children: ReactNode
}) {
  return (
    <article className={cn("flex flex-col gap-3 rounded-2xl border border-border p-5 text-sm leading-relaxed", className)}>
      <h3 className="text-base font-semibold text-bing-deep">{title}</h3>
      {children}
      {to && (
        <Link to={to} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "mt-auto self-start")}>
          {action}
        </Link>
      )}
    </article>
  )
}
