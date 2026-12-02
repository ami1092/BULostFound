import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react"
import { Link, useNavigate } from "react-router-dom"
import { ArrowLeft, CircleAlert, ImageUp, LoaderCircle, MapPin, Plus, Send, X } from "lucide-react"

import { Baxter } from "@/components/Baxter"
import { BrandMark } from "@/components/BrandMark"
import { ItemImage } from "@/components/ItemImage"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { DotPattern } from "@/components/ui/dot-pattern"
import { Input } from "@/components/ui/input"
import { authErrorPath, useAuth } from "@/lib/auth"
import {
  ApiAuthError,
  createItem,
  ITEM_LIMITS,
  ITEM_TYPE_META,
  ITEM_TYPES,
  type Item,
  type ItemType,
} from "@/lib/items"
import { cn } from "@/lib/utils"

type FormValues = {
  item_name: string
  item_type: ItemType | ""
  item_description: string
  found_location: string
  image_file: File | null
}

type FieldName = keyof FormValues
type FieldErrors = Partial<Record<FieldName, string>>

const EMPTY: FormValues = {
  item_name: "",
  item_type: "",
  item_description: "",
  found_location: "",
  image_file: null,
}

const MAX_IMAGE_MB = 10

/** Order matters: the first invalid field in this list gets focus on submit. */
const FIELD_ORDER: FieldName[] = ["item_name", "item_type", "item_description", "found_location", "image_file"]

/** Local object URL for a picked file, revoked when the file changes or the component unmounts. */
function useObjectUrl(file: File | null) {
  const [entry, setEntry] = useState<{ file: File; url: string } | null>(null)
  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    // Subscribing to an external resource (the object URL), so setting state here is intended.
    // oxlint-disable-next-line react/set-state-in-effect
    setEntry({ file, url })
    return () => URL.revokeObjectURL(url)
  }, [file])
  return file && entry?.file === file ? entry.url : ""
}

function validate(v: FormValues): FieldErrors {
  const e: FieldErrors = {}
  const name = v.item_name.trim()
  const description = v.item_description.trim()
  const location = v.found_location.trim()

  if (!name) e.item_name = "Give the item a short name."
  else if (name.length > ITEM_LIMITS.item_name) e.item_name = `Keep it under ${ITEM_LIMITS.item_name} characters.`

  if (!v.item_type) e.item_type = "Pick the category that fits best."

  if (!description) e.item_description = "Describe the item so its owner can recognize it."
  else if (description.length > ITEM_LIMITS.item_description)
    e.item_description = `Keep it to ${ITEM_LIMITS.item_description} characters.`

  if (!location) e.found_location = "Say where you found it."
  else if (location.length > ITEM_LIMITS.found_location)
    e.found_location = `Keep it under ${ITEM_LIMITS.found_location} characters.`

  // The photo is optional; without one the post shows the "No image for item" placeholder.
  if (v.image_file && !v.image_file.type.startsWith("image/")) e.image_file = "Choose an image file (JPG, PNG, HEIC…)."
  else if (v.image_file && v.image_file.size > MAX_IMAGE_MB * 1024 * 1024) e.image_file = `Keep the photo under ${MAX_IMAGE_MB} MB.`

  return e
}

type SubmitState = { status: "idle" } | { status: "submitting" } | { status: "error"; message: string }

export function PostItemPage() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const formRef = useRef<HTMLFormElement>(null)

  const [values, setValues] = useState<FormValues>(EMPTY)
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({})
  const [submitAttempted, setSubmitAttempted] = useState(false)
  const [submit, setSubmit] = useState<SubmitState>({ status: "idle" })
  const [posted, setPosted] = useState<Item | null>(null)
  const imagePreview = useObjectUrl(values.image_file)

  const errors = validate(values)
  const visibleError = (field: FieldName) => (submitAttempted || touched[field] ? errors[field] : undefined)
  const submitting = submit.status === "submitting"

  function set<K extends FieldName>(field: K, value: FormValues[K]) {
    setValues((v) => ({ ...v, [field]: value }))
    if (submit.status === "error") setSubmit({ status: "idle" })
  }

  function blur(field: FieldName) {
    setTouched((t) => ({ ...t, [field]: true }))
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (submitting) return
    setSubmitAttempted(true)

    const firstInvalid = FIELD_ORDER.find((f) => errors[f])
    if (firstInvalid) {
      formRef.current?.querySelector<HTMLElement>(`[data-field="${firstInvalid}"]`)?.focus()
      return
    }
    if (!session) return

    setSubmit({ status: "submitting" })
    try {
      const item = await createItem(session.access_token, {
        item_name: values.item_name.trim(),
        item_type: values.item_type as ItemType,
        item_description: values.item_description.trim(),
        found_location: values.found_location.trim(),
        // The photo isn't uploaded anywhere yet; it only lives in the browser for the preview.
        image_url: "",
        user_id: session.user.id,
      })
      setPosted(item)
      setSubmit({ status: "idle" })
      window.scrollTo({ top: 0 })
    } catch (err) {
      if (err instanceof ApiAuthError) {
        navigate(authErrorPath(err.reason, err.message), { replace: true, state: { email: session.user.email } })
        return
      }
      setSubmit({ status: "error", message: err instanceof Error ? err.message : "Something went wrong." })
    }
  }

  function resetForm() {
    setValues(EMPTY)
    setTouched({})
    setSubmitAttempted(false)
    setSubmit({ status: "idle" })
    setPosted(null)
  }

  return (
    <div className="min-h-dvh bg-white">
      <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" aria-label="BU Lost & Found home" className="rounded-lg focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            <BrandMark />
          </Link>
          <Link to="/" className={cn(buttonVariants({ variant: "outline" }), "h-10 gap-2 px-3")}>
            <ArrowLeft aria-hidden />
            <span>All items</span>
          </Link>
        </div>
      </header>

      <section className="relative isolate overflow-hidden bg-bing-green text-white">
        <DotPattern
          className="-z-10 text-white/15 [mask-image:linear-gradient(to_right,transparent,white_30%,white_70%,transparent)]"
          width={22}
          height={22}
        />
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Post a found item</h1>
          <p className="mt-2 max-w-xl text-white/85">
            Found something on campus? Share the details so its owner can track it down.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {posted ? (
          <PostedState item={posted} onPostAnother={resetForm} />
        ) : (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <form ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-6" aria-busy={submitting}>
              <Field
                label="Item name"
                field="item_name"
                error={visibleError("item_name")}
                hint="A short title, e.g. “Black North Face backpack”."
              >
                {(props) => (
                  <Input
                    {...props}
                    value={values.item_name}
                    onChange={(e) => set("item_name", e.target.value)}
                    onBlur={() => blur("item_name")}
                    maxLength={ITEM_LIMITS.item_name}
                    autoComplete="off"
                    className="h-11 rounded-xl px-3.5"
                  />
                )}
              </Field>

              <TypePicker
                value={values.item_type}
                error={visibleError("item_type")}
                onChange={(t) => {
                  set("item_type", t)
                  blur("item_type")
                }}
              />

              <Field
                label="Description"
                field="item_description"
                error={visibleError("item_description")}
                hint="Color, brand, markings, what's inside — anything the owner would recognize."
                counter={`${values.item_description.length}/${ITEM_LIMITS.item_description}`}
              >
                {(props) => (
                  <textarea
                    {...props}
                    value={values.item_description}
                    onChange={(e) => set("item_description", e.target.value)}
                    onBlur={() => blur("item_description")}
                    maxLength={ITEM_LIMITS.item_description}
                    rows={4}
                    className="w-full min-w-0 resize-y rounded-xl border border-input bg-transparent px-3.5 py-2.5 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm"
                  />
                )}
              </Field>

              <Field
                label="Where you found it"
                field="found_location"
                error={visibleError("found_location")}
                hint="Building and spot, e.g. “Bartle Library, 2nd floor study tables”."
              >
                {(props) => (
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-primary" aria-hidden />
                    <Input
                      {...props}
                      value={values.found_location}
                      onChange={(e) => set("found_location", e.target.value)}
                      onBlur={() => blur("found_location")}
                      maxLength={ITEM_LIMITS.found_location}
                      className="h-11 rounded-xl pr-3.5 pl-10"
                    />
                  </div>
                )}
              </Field>

              <Field
                label="Photo"
                optional
                field="image_file"
                error={visibleError("image_file")}
                hint={`Choose a photo of the item from your files (max ${MAX_IMAGE_MB} MB). Skip it and the post shows a “No image for item” placeholder.`}
              >
                {(props) => (
                  <PhotoPicker
                    {...props}
                    file={values.image_file}
                    previewUrl={imagePreview}
                    onChange={(file) => {
                      set("image_file", file)
                      blur("image_file")
                    }}
                  />
                )}
              </Field>

              {submit.status === "error" && (
                <Alert variant="destructive" className="border-destructive/30">
                  <CircleAlert aria-hidden />
                  <AlertTitle>Couldn&apos;t post the item</AlertTitle>
                  <AlertDescription>{submit.message}</AlertDescription>
                </Alert>
              )}

              <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:justify-end">
                <Link to="/" className={cn(buttonVariants({ variant: "outline" }), "h-11 px-4")}>
                  Cancel
                </Link>
                <Button type="submit" disabled={submitting} className="h-11 gap-2 px-5 text-base">
                  {submitting ? <LoaderCircle className="animate-spin" aria-hidden /> : <Send aria-hidden />}
                  {submitting ? "Posting…" : "Post item"}
                </Button>
              </div>
            </form>

            <aside aria-label="Preview" className="lg:sticky lg:top-24 lg:self-start">
              <p className="mb-2 text-sm font-semibold text-bing-deep">Preview</p>
              <PreviewCard values={values} imageUrl={imagePreview} />
              <p className="mt-2 text-xs text-muted-foreground">This is how your post will look in the list.</p>
            </aside>
          </div>
        )}
      </main>
    </div>
  )
}

type ControlProps = {
  id: string
  "data-field": FieldName
  "aria-invalid": boolean | undefined
  "aria-describedby": string
  required: boolean
}

function Field({
  label,
  optional = false,
  field,
  error,
  hint,
  counter,
  children,
}: {
  label: string
  optional?: boolean
  field: FieldName
  error?: string
  hint: string
  counter?: string
  children: (props: ControlProps) => ReactNode
}) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-bing-deep">
          {label}
          {optional && <span className="ml-1.5 font-normal text-muted-foreground">(optional)</span>}
        </label>
        {counter && <span className="text-xs text-muted-foreground tabular-nums">{counter}</span>}
      </div>
      {children({
        id,
        "data-field": field,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? `${errorId} ${hintId}` : hintId,
        required: !optional,
      })}
      {error && (
        <p id={errorId} className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-destructive">
          <CircleAlert className="size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
      <p id={hintId} className="mt-1.5 text-sm text-muted-foreground">
        {hint}
      </p>
    </div>
  )
}

function TypePicker({
  value,
  error,
  onChange,
}: {
  value: ItemType | ""
  error?: string
  onChange: (t: ItemType) => void
}) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <fieldset aria-describedby={error ? errorId : undefined}>
      <legend className="mb-1.5 text-sm font-semibold text-bing-deep">Category</legend>
      <div className="flex flex-wrap gap-2">
        {ITEM_TYPES.map((t, i) => {
          const { label, icon: Icon } = ITEM_TYPE_META[t]
          const checked = value === t
          return (
            <label
              key={t}
              className={cn(
                "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors duration-200",
                "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                checked
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-white text-foreground hover:border-primary/40 hover:bg-bing-tint",
                error && !checked && "border-destructive/50",
              )}
            >
              <input
                type="radio"
                name="item_type"
                value={t}
                checked={checked}
                onChange={() => onChange(t)}
                className="sr-only"
                // Only the first radio is the focus target for validation
                data-field={i === 0 ? "item_type" : undefined}
                aria-invalid={error ? true : undefined}
                required
              />
              <Icon className="size-4" aria-hidden />
              {label}
            </label>
          )
        })}
      </div>
      {error && (
        <p id={errorId} className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-destructive">
          <CircleAlert className="size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </fieldset>
  )
}

function PhotoPicker({
  file,
  previewUrl,
  onChange,
  ...controlProps
}: ControlProps & {
  file: File | null
  previewUrl: string
  onChange: (file: File | null) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const invalid = controlProps["aria-invalid"]

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    onChange(e.target.files?.[0] ?? null)
  }

  function clear() {
    if (inputRef.current) inputRef.current.value = ""
    onChange(null)
    inputRef.current?.focus()
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-dashed transition-colors",
        "has-[:focus-visible]:border-ring has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
        invalid ? "border-destructive ring-3 ring-destructive/20" : "border-input hover:border-primary/50 hover:bg-bing-tint/50",
      )}
    >
      <input
        {...controlProps}
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleChange}
        className="absolute inset-0 z-10 cursor-pointer opacity-0"
      />
      {file && previewUrl ? (
        <div className="flex items-center gap-3 p-3">
          <img src={previewUrl} alt="" className="size-16 shrink-0 rounded-lg bg-muted object-cover" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
            <p className="text-xs text-muted-foreground">
              {(file.size / (1024 * 1024)).toFixed(1)} MB · Click to choose a different photo
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={clear}
            aria-label="Remove photo"
            className="relative z-20 shrink-0"
          >
            <X aria-hidden />
          </Button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-1.5 px-4 py-8 text-center">
          <ImageUp className="size-8 text-primary" strokeWidth={1.5} aria-hidden />
          <p className="text-sm font-medium text-foreground">
            <span className="text-primary">Choose a photo</span> or drag it here
          </p>
          <p className="text-xs text-muted-foreground">JPG, PNG, HEIC or WebP</p>
        </div>
      )}
    </div>
  )
}

function PreviewCard({ values, imageUrl }: { values: FormValues; imageUrl: string }) {
  const type: ItemType = values.item_type || "other"
  const meta = ITEM_TYPE_META[type]
  const Icon = meta.icon
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      {/* key resets the image's error state whenever the photo changes */}
      <ItemImage key={imageUrl} src={imageUrl} alt={values.item_name || "Item photo"} />
      <div className="flex flex-col gap-2 p-4">
        <Badge variant="secondary" className={cn("gap-1", !values.item_type && "opacity-60")}>
          <Icon aria-hidden />
          {values.item_type ? meta.label : "Category"}
        </Badge>
        <p className={cn("font-semibold leading-snug break-words", values.item_name ? "text-foreground" : "text-muted-foreground")}>
          {values.item_name || "Item name"}
        </p>
        <p className="line-clamp-2 text-sm break-words text-muted-foreground">
          {values.item_description || "Description of the item."}
        </p>
        <p className="flex items-start gap-1.5 pt-1 text-sm font-medium break-words text-bing-deep">
          <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          {values.found_location || "Where it was found"}
        </p>
      </div>
    </div>
  )
}

function PostedState({ item, onPostAnother }: { item: Item; onPostAnother: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center text-center" role="status">
      <Baxter alt="" className="w-24" />
      <h2 className="mt-4 text-xl font-bold text-bing-deep">Item posted</h2>
      <p className="mt-1 text-muted-foreground">
        Thanks for helping out. <span className="font-medium text-foreground">{item.item_name}</span> is now listed as
        item #{item.id}.
      </p>
      <div className="mt-6 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
        <Link to="/" className={cn(buttonVariants(), "h-11 px-5 text-base")}>
          View all items
        </Link>
        <Button variant="outline" className="h-11 gap-2 px-5" onClick={onPostAnother}>
          <Plus aria-hidden />
          Post another
        </Button>
      </div>
    </div>
  )
}
