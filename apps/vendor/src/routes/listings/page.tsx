/* eslint-disable react-refresh/only-export-components */
import { useMemo, useState } from "react"
import { useLoaderData, useRevalidator } from "react-router-dom"
import { getAuthHeaders } from "@mercurjs/vendor"

export const config = { label: "Quick listing", rank: 20 }
export const handle = { breadcrumb: "Quick listing" }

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

  const category = useMemo(
    () => categories.find((item) => item.id === categoryId) ?? categories[0],
    [categories, categoryId]
  )

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setMessage(null)
    try {
      const response = await api("/vendor/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category_id: categoryId,
          description,
          image_url: imageUrl,
          attributes: values,
          price_mode: priceMode,
          price_amount: priceAmount,
        }),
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
      revalidator.revalidate()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save listing")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold">Add a product</h1>
        <p className="mt-1 max-w-2xl text-sm text-ui-fg-subtle">
          Start with the basics. Only the fields useful for this category are
          shown; everything except product name and category is optional.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-ui-border-error p-3 text-sm text-ui-fg-error">
          {error}
        </div>
      )}
      {message && (
        <div className="mb-4 rounded-md border border-ui-border-success p-3 text-sm">
          {message}
        </div>
      )}

      <form onSubmit={submit} className="max-w-3xl space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Product name *</span>
            <input
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="min-h-10 rounded-md border bg-ui-bg-field px-3"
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
              className="min-h-10 rounded-md border bg-ui-bg-field px-3"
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
            className="min-h-10 rounded-md border bg-ui-bg-field px-3"
            placeholder="https://…"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">Short description</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="min-h-24 rounded-md border bg-ui-bg-field px-3 py-2"
            placeholder="What should a buyer know before visiting?"
          />
        </label>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Price type</span>
            <select
              value={priceMode}
              onChange={(event) => setPriceMode(event.target.value)}
              className="min-h-10 rounded-md border bg-ui-bg-field px-3"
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
                className="min-h-10 rounded-md border bg-ui-bg-field px-3"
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
                    className="min-h-10 rounded-md border bg-ui-bg-field px-3"
                    placeholder="Optional"
                  />
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <button
          type="submit"
          disabled={saving}
          className="min-h-10 rounded-md bg-ui-button-inverted px-5 text-sm font-medium text-ui-fg-on-inverted disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save listing"}
        </button>
      </form>
    </div>
  )
}