/* eslint-disable react-refresh/only-export-components */
import { useMemo, useState } from "react"
import { useLoaderData, useRevalidator } from "react-router-dom"
import { getAuthHeaders } from "@mercurjs/vendor"
import { Alert, Button, Container, Heading, Input, Text } from "@medusajs/ui"

// This route is reached from the Products page's "Add product" action. Keeping
// it out of the sidebar prevents two competing catalog destinations.
export const handle = { breadcrumb: "Add product" }

type AttributeKey = string
type Category = {
  id: string
  label: string
  attributes: AttributeKey[]
}
type TemplatesResponse = {
  categories: Category[]
  attributes: Record<string, string>
}
type Draft = {
  id: string
  title: string
  category_id: string
  description?: string | null
  image_url?: string | null
  attributes?: Record<string, string>
  price_mode?: string
  price_amount?: number | null
  source_url?: string
  source_price_text?: string | null
  warnings?: string[]
}
type ImportResponse = {
  draft: Draft
  extractor: string
  message?: string
}


declare const __BACKEND_URL__: string

async function api(path: string, init?: RequestInit) {
  return fetch(`${__BACKEND_URL__}${path}`, {
    ...init,
    credentials: "omit",
    headers: {
      ...(init?.headers || {}),
      ...(await getAuthHeaders()),
    },
  })
}

export async function loader(): Promise<TemplatesResponse> {
  const response = await api("/vendor/listings/templates")
  if (!response.ok) throw new Error("Unable to load listing fields")
  return response.json()
}

const PRICE_MODES = [
  { value: "fixed", label: "Fixed price" },
  { value: "negotiable", label: "Negotiable" },
  { value: "starting_from", label: "Starting from" },
  { value: "on_request", label: "Price on request" },
]

function cleanProductUrl(value: string): string | null {
  // Product links pasted from JSON, Markdown, or a shell sometimes escape the
  // protocol as `https\://`. Accept that harmless representation, but keep the
  // request strictly limited to public HTTP(S) URLs.
  const markdownLink = value.trim().match(/^\[[^\]]*\]\((https?:\/\/[^\s)]+)\)$/i)
  const cleaned = (markdownLink?.[1] ?? value)
    .trim()
    .replace(/^(https?):\\+\/+?/i, "$1://")
    .replace(/\\([?&=_])/g, "$1")
  try {
    const url = new URL(cleaned)
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : null
  } catch {
    return null
  }
}

function isAmazonProductUrl(url: string): boolean {
  try {
    return /(^|\.)amazon\.[a-z.]+$/i.test(new URL(url).hostname)
  } catch {
    return false
  }
}

export default function QuickListingPage() {
  const { categories, attributes: attributeLabels } =
    useLoaderData() as TemplatesResponse
  const revalidator = useRevalidator()
  const [categoryId, setCategoryId] = useState("general")
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [imageUrl, setImageUrl] = useState("")
  const [priceMode, setPriceMode] = useState("on_request")
  const [priceAmount, setPriceAmount] = useState("")
  const [values, setValues] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [importUrl, setImportUrl] = useState("")
  const [importing, setImporting] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [extractor, setExtractor] = useState<string | null>(null)
  const [capturing, setCapturing] = useState(false)
  const [capture, setCapture] = useState<string | null>(null)
  const [captureError, setCaptureError] = useState<string | null>(null)

  const category = useMemo(
    () => categories.find((item) => item.id === categoryId) ?? categories[0],
    [categories, categoryId]
  )
  const sourceUrl = cleanProductUrl(importUrl)

  const captureSourcePage = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setCaptureError("Screen capture is not supported in this browser. Upload a screenshot instead.")
      return
    }
    setCapturing(true)
    setCaptureError(null)
    let stream: MediaStream | null = null
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 1, max: 1 } },
        audio: false,
      })
      const video = document.createElement("video")
      video.srcObject = stream
      video.muted = true
      video.playsInline = true
      await video.play()

      const width = video.videoWidth
      const height = video.videoHeight
      if (!width || !height) throw new Error("Could not read the selected screen.")
      const scale = Math.min(1, 1600 / width)
      const canvas = document.createElement("canvas")
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      const context = canvas.getContext("2d")
      if (!context) throw new Error("Could not capture the selected screen.")
      context.drawImage(video, 0, 0, canvas.width, canvas.height)
      setCapture(canvas.toDataURL("image/jpeg", 0.85))
    } catch (err) {
      const message = err instanceof Error ? err.message : "Screen capture was cancelled."
      setCaptureError(
        message === "Permission denied" || message === "NotAllowedError"
          ? "Screen capture was cancelled."
          : message
      )
    } finally {
      stream?.getTracks().forEach((track) => track.stop())
      setCapturing(false)
    }
  }

  const applyDraft = (imported: Draft) => {
    setDraft(imported)
    setTitle(imported.title || "")
    setDescription(imported.description || "")
    setImageUrl(imported.image_url || "")
    setCategoryId(imported.category_id || "general")
    setValues(imported.attributes || {})
    setPriceMode(imported.price_mode || "on_request")
    setPriceAmount(
      imported.price_amount === null || imported.price_amount === undefined
        ? ""
        : String(imported.price_amount)
    )
    setMessage(
      "Draft imported. Review the fields, confirm price and availability, then save."
    )
    setError(null)
  }

  const importFromLink = async () => {
    const url = cleanProductUrl(importUrl)
    if (!url) {
      setError("Paste a complete product link that starts with https:// or http://.")
      return
    }
    if (isAmazonProductUrl(url)) {
      // This call happens directly from the seller's click, so browsers allow
      // the new tab without treating it as an unsolicited popup. We cannot
      // read the page, but the seller can complete any verification there and
      // return to use the explicit screen-capture picker.
      window.open(url, "_blank", "noopener,noreferrer")
      setError(null)
      setMessage("The product page opened in a new tab. Return here and capture it when you are ready.")
      return
    }
    setImporting(true)
    setError(null)
    setMessage(null)
    try {
      const response = await api("/vendor/listings/import-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      })
      const data = (await response.json()) as ImportResponse
      if (!response.ok) {
        throw new Error(data.message || "Could not import this product URL")
      }
      applyDraft(data.draft)
      setExtractor(data.extractor)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import product")
    } finally {
      setImporting(false)
    }
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setMessage(null)
    try {
      const payload = {
        title,
        category_id: categoryId,
        description,
        image_url: imageUrl,
        attributes: values,
        price_mode: priceMode,
        price_amount: priceAmount,
      }
      const response = draft
        ? await api(`/vendor/listings/import-drafts/${draft.id}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await api("/vendor/listings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || "Could not save listing")
      setMessage("Listing created. Add another one below.")
      setTitle("")
      setDescription("")
      setImageUrl("")
      setValues({})
      setPriceAmount("")
      setPriceMode("on_request")
      setDraft(null)
      setExtractor(null)
      setImportUrl("")
      revalidator.revalidate()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save listing")
    } finally {
      setSaving(false)
    }
  }

  const discardDraft = async () => {
    if (!draft) return
    try {
      await api(`/vendor/listings/import-drafts/${draft.id}`, {
        method: "DELETE",
      })
    } finally {
      setDraft(null)
      setExtractor(null)
      setImportUrl("")
      setMessage("Import discarded.")
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <div className="mb-6">
        <Heading level="h1">New listing</Heading>
        <Text size="small" className="mt-1 text-ui-fg-subtle">
          Add the product details buyers need before they visit your shop.
        </Text>
      </div>

      {error && (
        <Alert variant="error" className="mb-4">
          {error}
        </Alert>
      )}
      {message && (
        <Alert variant="success" className="mb-4">
          {message}
        </Alert>
      )}

      <Container className="mb-6 divide-y p-0">
        <div className="px-6 py-4">
          <Heading level="h2">Import from a product link</Heading>
          <Text size="small" className="mt-1 text-ui-fg-subtle">
            Optional. We will prefill the listing; you review and save it.
          </Text>
        </div>
        <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row">
          <Input
            type="text"
            value={importUrl}
            onChange={(event) => setImportUrl(event.target.value)}
            className="flex-1"
            placeholder="https://example.com/product"
            aria-label="Product link"
          />
          <Button
            type="button"
            onClick={() => void importFromLink()}
            disabled={importing || !importUrl.trim()}
            isLoading={importing}
          >
            Import details
          </Button>
        </div>
        {draft && (
          <div className="flex flex-wrap items-center gap-2 px-6 py-3 text-xs text-ui-fg-subtle">
            <span>
              Draft from {new URL(draft.source_url || "https://example.com").hostname}
              {extractor ? ` · ${extractor}` : ""}
            </span>
            <Button
              type="button"
              onClick={() => void discardDraft()}
              variant="transparent"
              size="small"
            >
              Discard draft
            </Button>
          </div>
        )}
        {draft?.warnings?.length ? (
          <ul className="list-disc px-10 pb-4 text-xs text-ui-fg-subtle">
            {draft.warnings.map((warning, index) => (
              <li key={`${warning}-${index}`}>{warning}</li>
            ))}
          </ul>
        ) : null}
      </Container>

      {sourceUrl && !draft ? (
        <Container className="mb-6 divide-y p-0">
          <div className="px-6 py-4">
            <Heading level="h2">Capture product details</Heading>
            <Text size="small" className="mt-1 text-ui-fg-subtle">
              Open the source page, complete any verification there, then capture the visible product details as a reference while filling this form.
            </Text>
          </div>
          <div className="flex flex-wrap items-center gap-3 px-6 py-4">
            <Button asChild type="button" variant="secondary">
              <a href={sourceUrl} target="_blank" rel="noreferrer">
                Open source page
              </a>
            </Button>
            <Button type="button" variant="secondary" onClick={() => void captureSourcePage()} isLoading={capturing}>
              Capture screen
            </Button>
            <Text size="small" className="text-ui-fg-subtle">
              Your browser asks you to choose the tab or window. The capture stays on this device and is not published.
            </Text>
          </div>
          {captureError ? (
            <Alert variant="error" className="mx-6 my-4">
              {captureError}
            </Alert>
          ) : null}
          {capture ? (
            <div className="px-6 py-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <Text size="small" weight="plus">Captured reference</Text>
                <Button type="button" variant="transparent" size="small" onClick={() => setCapture(null)}>
                  Remove
                </Button>
              </div>
              <img src={capture} alt="Captured product reference" className="max-h-96 rounded border object-contain" />
            </div>
          ) : null}
        </Container>
      ) : null}

      <form onSubmit={submit}>
        <Container className="divide-y p-0">
          <div className="px-6 py-4">
            <Heading level="h2">Listing details</Heading>
            <Text size="small" className="mt-1 text-ui-fg-subtle">
              Fields marked with an asterisk are required.
            </Text>
          </div>
          <div className="space-y-5 px-6 py-6">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Product name *</span>
            <input
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="w-full"
              placeholder="e.g. Bosch GSB 600 drill"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Category *</span>
            <select
              required
              value={categoryId}
              onChange={(event) => {
                setCategoryId(event.target.value)
                setValues({})
              }}
              className="min-h-10 w-full rounded-md border bg-ui-bg-field px-3"
            >
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">Photo URL</span>
          <input
            type="url"
            value={imageUrl}
            onChange={(event) => setImageUrl(event.target.value)}
            className="w-full"
            placeholder="https://…"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">Short description</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="min-h-24 w-full rounded-md border bg-ui-bg-field px-3 py-2"
            placeholder="What should a buyer know before visiting?"
          />
        </label>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Price type</span>
            <select
              value={priceMode}
              onChange={(event) => setPriceMode(event.target.value)}
              className="min-h-10 w-full rounded-md border bg-ui-bg-field px-3"
            >
              {PRICE_MODES.map((mode) => (
                <option key={mode.value} value={mode.value}>
                  {mode.label}
                </option>
              ))}
            </select>
          </label>

          {priceMode !== "on_request" && (
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">Price (INR)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={priceAmount}
                onChange={(event) => setPriceAmount(event.target.value)}
                className="w-full"
                placeholder="e.g. 2499"
              />
            </label>
          )}
        </div>

        {category.attributes.length > 0 && (
          <fieldset className="rounded-lg border p-4">
            <legend className="px-1 text-sm font-medium">
              {category.label} details
            </legend>
            <p className="mb-4 text-xs text-ui-fg-subtle">
              Fill only what helps a buyer identify the right item. Everything
              here is optional.
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              {category.attributes.map((key) => (
                <label key={key} className="flex flex-col gap-1.5 text-sm">
                  <span>{attributeLabels[key] || key}</span>
                  <input
                    value={values[key] || ""}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        [key]: event.target.value,
                      }))
                    }
                    className="w-full"
                    placeholder="Optional"
                  />
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div className="flex justify-end border-t pt-5">
        <Button
          type="submit"
          isLoading={saving}
        >
          {draft ? "Save listing" : "Create listing"}
        </Button>
        </div>
          </div>
        </Container>
      </form>
    </div>
  )
}
