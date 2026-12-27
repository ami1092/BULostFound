import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { CircleAlert, ImageUp, LoaderCircle, Mail, MapPin, Send, X } from "lucide-react"

import { ItemImage } from "@/components/ItemImage"
import { Textarea } from "@/components/Textarea"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAction } from "@/lib/hooks"
import {
  IMAGE_TYPES,
  ITEM_LIMITS,
  ITEM_TYPE_META,
  ITEM_TYPES,
  MAX_IMAGE_MB,
  type ItemFields,
  type ItemType,
  type PostType,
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

function validate(v: FormValues, postType: PostType): FieldErrors {
  const e: FieldErrors = {}
  const name = v.item_name.trim()
  const description = v.item_description.trim()
  const location = v.found_location.trim()

  if (!name) e.item_name = "Give the item a short name."
  else if (name.length > ITEM_LIMITS.item_name) e.item_name = `Keep it under ${ITEM_LIMITS.item_name} characters.`

  if (!v.item_type) e.item_type = "Pick the category that fits best."

  if (!description) e.item_description = postType === "lost" ? "Describe the item so it can be recognized." : "Describe the item so its owner can be found."
  else if (description.length > ITEM_LIMITS.item_description)
    e.item_description = `Keep it to ${ITEM_LIMITS.item_description} characters.`

  if (!location) e.found_location = postType === "lost" ? "Say where you last had it." : "Say where you found it."
  else if (location.length > ITEM_LIMITS.found_location)
    e.found_location = `Keep it under ${ITEM_LIMITS.found_location} characters.`

  // The photo is optional; without one the post shows the "No image for item" placeholder.
  if (v.image_file && !IMAGE_TYPES.includes(v.image_file.type)) e.image_file = "Choose a JPG, PNG or WebP image."
  else if (v.image_file && v.image_file.size > MAX_IMAGE_MB * 1024 * 1024) e.image_file = `Keep the photo under ${MAX_IMAGE_MB} MB.`

  return e
}

/** The form for a new post, or for editing one when `initial` is given. */
export function PostForm({
  postType,
  initial,
  submitLabel,
  disabled = false,
  onSubmit,
}: {
  postType: PostType
  initial?: ItemFields & { image_url: string }
  submitLabel: string
  disabled?: boolean
  /** `imageFile` is the newly chosen photo, or null when none was picked (an edit then keeps the current one). */
  onSubmit: (fields: ItemFields, imageFile: File | null) => Promise<unknown>
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const lost = postType === "lost"

  const [values, setValues] = useState<FormValues>(() =>
    initial
      ? {
          item_name: initial.item_name,
          item_type: initial.item_type,
          item_description: initial.item_description,
          found_location: initial.found_location,
          image_file: null,
        }
      : EMPTY,
  )
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({})
  const [submitAttempted, setSubmitAttempted] = useState(false)
  const { busy: submitting, error: submitError, run } = useAction()
  const imagePreview = useObjectUrl(values.image_file) || (initial?.image_url ?? "")

  const errors = validate(values, postType)
  const visibleError = (field: FieldName) => (submitAttempted || touched[field] ? errors[field] : undefined)

  function set<K extends FieldName>(field: K, value: FormValues[K]) {
    setValues((v) => ({ ...v, [field]: value }))
  }

  function blur(field: FieldName) {
    setTouched((t) => ({ ...t, [field]: true }))
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (submitting || disabled) return
    setSubmitAttempted(true)

    const firstInvalid = FIELD_ORDER.find((f) => errors[f])
    if (firstInvalid) {
      formRef.current?.querySelector<HTMLElement>(`[data-field="${firstInvalid}"]`)?.focus()
      return
    }
    void run(() =>
      onSubmit({
        item_name: values.item_name.trim(),
        item_type: values.item_type as ItemType,
        item_description: values.item_description.trim(),
        found_location: values.found_location.trim(),
      }, values.image_file),
    )
  }

  return (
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
          hint={
            lost
              ? "Color, brand, markings, what's inside. Anything that proves it's yours."
              : "Color, brand, markings, what's inside. Anything the owner would recognize."
          }
          counter={`${values.item_description.length}/${ITEM_LIMITS.item_description}`}
        >
          {(props) => (
            <Textarea
              {...props}
              value={values.item_description}
              onChange={(e) => set("item_description", e.target.value)}
              onBlur={() => blur("item_description")}
              maxLength={ITEM_LIMITS.item_description}
              rows={4}
            />
          )}
        </Field>

        <Field
          label={lost ? "Where you last had it" : "Where you found it"}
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
          hint={
            initial?.image_url
              ? `Choose a new photo to replace the current one (max ${MAX_IMAGE_MB} MB), or leave it to keep it.`
              : `Choose a photo of the item from your files (max ${MAX_IMAGE_MB} MB).`
          }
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

        <p className="flex items-start gap-2 rounded-xl bg-bing-tint p-4 text-sm text-bing-deep">
          <Mail className="mt-0.5 size-4 shrink-0" aria-hidden />
          Your email is visible to admins. If an admin finds a likely match, they may share your email and this post with
          the other person.
        </p>

        {submitError && (
          <Alert variant="destructive" className="border-destructive/30">
            <CircleAlert aria-hidden />
            <AlertTitle>Couldn&apos;t save your post</AlertTitle>
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:justify-end">
          <Link to="/" className={cn(buttonVariants({ variant: "outline" }), "h-11 px-4")}>
            Cancel
          </Link>
          <Button type="submit" disabled={submitting || disabled} className="h-11 gap-2 px-5 text-base">
            {submitting ? <LoaderCircle className="animate-spin" aria-hidden /> : <Send aria-hidden />}
            {submitting ? "Saving…" : submitLabel}
          </Button>
        </div>
      </form>

      <aside aria-label="Preview" className="lg:sticky lg:top-24 lg:self-start">
        <p className="mb-2 text-sm font-semibold text-bing-deep">Preview</p>
        <PreviewCard values={values} imageUrl={imagePreview} />
        <p className="mt-2 text-xs text-muted-foreground">This is how your post will look in the list.</p>
      </aside>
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
        accept={IMAGE_TYPES.join(",")}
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
          <p className="text-xs text-muted-foreground">JPG, PNG or WebP</p>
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
          {values.found_location || "Location"}
        </p>
      </div>
    </div>
  )
}
