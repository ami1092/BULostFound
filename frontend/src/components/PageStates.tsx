import type { ReactNode } from "react"
import { CircleAlert, Info, LoaderCircle, RefreshCw } from "lucide-react"

import { Baxter } from "@/components/Baxter"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

export function LoadingScreen({ label }: { label: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-white" role="status">
      <LoaderCircle className="size-8 animate-spin text-primary" aria-hidden />
      <span className="sr-only">{label}</span>
    </div>
  )
}

export function LoadingGrid() {
  return (
    <>
      <p role="status" className="sr-only">
        Loading…
      </p>
      <ul className="mt-6 grid gap-6 sm:grid-cols-[repeat(auto-fill,minmax(15.5rem,1fr))]" aria-hidden>
        {Array.from({ length: 4 }, (_, i) => (
          <li key={i} className="overflow-hidden rounded-2xl border border-border">
            <Skeleton className="aspect-[3/2] w-full rounded-none" />
            <div className="space-y-2.5 p-4">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-full" />
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mx-auto mt-10 flex max-w-md flex-col items-center text-center">
      <Baxter alt="" className="w-24" />
      <h2 className="mt-4 text-lg font-semibold text-bing-deep">{title}</h2>
      {children && <div className="mt-1 text-muted-foreground">{children}</div>}
    </div>
  )
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Alert variant="destructive" className="mt-6 border-destructive/30">
      <CircleAlert aria-hidden />
      <AlertTitle>Couldn&apos;t load this</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {message}
        <RetryButton onClick={onRetry} />
      </AlertDescription>
    </Alert>
  )
}

export function SampleNotice({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert className="mb-6 border-primary/25 bg-bing-tint text-bing-deep">
      <Info aria-hidden />
      <AlertTitle>Showing sample data</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-2 text-bing-deep/85">
        The backend couldn&apos;t be reached or had a problem, so these are example items and can&apos;t be changed.
        <RetryButton onClick={onRetry} />
      </AlertDescription>
    </Alert>
  )
}

/** For features that are waiting on the backend. */
export function PreviewNotice({ children }: { children: ReactNode }) {
  return (
    <Alert className="mb-6 border-primary/25 bg-bing-tint text-bing-deep">
      <Info aria-hidden />
      <AlertTitle>Not available yet</AlertTitle>
      <AlertDescription className="text-bing-deep/85">{children}</AlertDescription>
    </Alert>
  )
}

/** A failed button action, shown next to the button. */
export function ActionError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="flex items-center gap-1.5 text-sm font-medium text-destructive">
      <CircleAlert className="size-4 shrink-0" aria-hidden />
      {message}
    </p>
  )
}

function RetryButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="link" className="h-auto gap-1 p-0 text-primary" onClick={onClick}>
      <RefreshCw aria-hidden /> Retry
    </Button>
  )
}
