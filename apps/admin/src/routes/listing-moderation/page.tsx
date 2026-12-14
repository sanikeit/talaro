/* eslint-disable react-refresh/only-export-components */
import { useEffect, useMemo, useState } from "react"
import { useLoaderData, useRevalidator } from "react-router-dom"
import { getAuthHeaders } from "@mercurjs/admin"

export const config = { label: "Listing moderation", rank: 25 }
export const handle = { breadcrumb: "Listing moderation" }

declare const __BACKEND_URL__: string

type Category = { id: string; label: string; attributes: string[] }
type Templates = {
  categories: Category[]
  attributes: Record<string, string>
}
type Listing = {
  product_id: string
  offer_id: string
  seller_id: string
  seller_name: string
  title: string
  description: string | null
  image_url: string | null
  status: string
  category_id: string
  attributes: Record<string, string>
  price_mode: string
  price_amount: number | null
  price_display_amount: number | null
  currency: string
  created_at: string | null
}
type ModerationAction = {
  id: string
  admin_id: string
  action: string
  reason?: string | null
  created_at?: string
}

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

export async function loader(): Promise<{
  listings: Listing[]
  templates: Templates
}> {
  const [listingsResponse, templatesResponse] = await Promise.all([
    api("/admin/listings"),
    api("/admin/listings/templates"),
  ])
  if (!listingsResponse.ok) {
    throw new Error(`Unable to load listings (${listingsResponse.status})`)
  }
  if (!templatesResponse.ok) {
    throw new Error(`Unable to load listing fields (${templatesResponse.status})`)
  }
  return {
    listings: (await listingsResponse.json()).listings,
    templates: await templatesResponse.json(),
  }
}

export default function ListingModerationPage() {
  const { listings, templates } = useLoaderData() as Awaited<
    ReturnType<typeof loader>
  >
  const revalidator = useRevalidator()
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const selected = useMemo(
    () => listings.find((listing) => listing.product_id === selectedId) ?? null,
    [listings, selectedId]
  )

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold">Listing moderation</h1>
        <p className="mt-1 max-w-3xl text-sm text-ui-fg-subtle">
          Correct public product information or hide a listing. Seller price,
          price type, stock and availability stay under the seller's control.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(420px,560px)]">
        <div>
          <ListingSearch
            listings={listings}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </div>

        {selected ? (
          <ModerationEditor
            key={selected.product_id}
            listing={selected}
            templates={templates}
            onChanged={() => revalidator.revalidate()}
          />
        ) : (
          <div className="rounded-lg border border-dashed p-8 text-center text-sm text-ui-fg-subtle">
            Select a listing to moderate.
          </div>
        )}
      </div>
    </div>
  )
}

function ListingSearch({
  listings,
  selectedId,
  onSelect,
}: {
  listings: Listing[]
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const visible = listings.filter(
    (listing) =>
      (statusFilter === "all" || listing.status === statusFilter) &&
      (!query.trim() ||
        `${listing.title} ${listing.seller_name}`
          .toLowerCase()
          .includes(query.toLowerCase()))
  )

  return (
    <>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search product or seller"
          className="min-h-10 flex-1 rounded-md border bg-ui-bg-field px-3 text-sm"
        />
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className="min-h-10 rounded-md border bg-ui-bg-field px-3 text-sm"
        >
          <option value="all">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Hidden</option>
        </select>
      </div>
      <div className="overflow-hidden rounded-lg border">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-ui-bg-subtle text-ui-fg-subtle">
            <tr>
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">Seller</th>
              <th className="px-4 py-3 font-medium">Price</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((listing) => (
              <tr
                key={`${listing.product_id}:${listing.offer_id}`}
                onClick={() => onSelect(listing.product_id)}
                className={`cursor-pointer border-b last:border-0 hover:bg-ui-bg-base-hover ${
                  selectedId === listing.product_id
                    ? "bg-ui-bg-base-hover"
                    : ""
                }`}
              >
                <td className="px-4 py-3">
                  <div className="font-medium">{listing.title}</div>
                  <div className="text-xs text-ui-fg-subtle">
                    {listing.category_id}
                  </div>
                </td>
                <td className="px-4 py-3">{listing.seller_name}</td>
                <td className="px-4 py-3">
                  {listing.price_mode === "on_request"
                    ? "On request"
                    : `₹${(listing.price_display_amount ?? listing.price_amount ?? 0).toLocaleString("en-IN")}`}
                  <div className="text-xs text-ui-fg-subtle">
                    {listing.price_mode.replace("_", " ")}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded px-2 py-1 text-xs ${
                      listing.status === "published"
                        ? "bg-ui-bg-success text-ui-fg-success"
                        : "bg-ui-bg-subtle text-ui-fg-subtle"
                    }`}
                  >
                    {listing.status === "published" ? "Published" : "Hidden"}
                  </span>
                </td>
              </tr>
            ))}
            {!visible.length && (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-10 text-center text-ui-fg-subtle"
                >
                  No listings found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}

function ModerationEditor({
  listing,
  templates,
  onChanged,
}: {
  listing: Listing
  templates: Templates
  onChanged: () => void
}) {
  const productId = listing.product_id
  const [title, setTitle] = useState(listing.title)
  const [categoryId, setCategoryId] = useState(listing.category_id)
  const [description, setDescription] = useState(listing.description || "")
  const [imageUrl, setImageUrl] = useState(listing.image_url || "")
  const [attributes, setAttributes] = useState<Record<string, string>>(
    listing.attributes || {}
  )
  const [actions, setActions] = useState<ModerationAction[]>([])
  const [reason, setReason] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  // Fetch only audit entries asynchronously; public fields come from the
  // already-loaded listing and are initialized without a state-setting effect.
  useEffect(() => {
    let active = true
    api(`/admin/listings/${productId}`)
      .then((response) => response.json())
      .then((data) => {
        if (active) setActions(data.actions || [])
      })
      .catch(() => {
        if (active) setActions([])
      })
    return () => {
      active = false
    }
  }, [productId])

  const category = templates.categories.find((item) => item.id === categoryId)

  const save = async (status?: "published" | "draft") => {
    if (status === "draft" && !reason.trim()) {
      setError("Enter a reason before hiding this listing.")
      return
    }
    setSaving(true)
    setError(null)
    setMessage(null)
    try {
      const response = await api(`/admin/listings/${productId}/moderate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category_id: categoryId,
          description,
          image_url: imageUrl,
          attributes,
          reason,
          ...(status ? { status } : {}),
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || "Could not save changes")
      setMessage(status === "draft" ? "Listing hidden." : "Changes saved.")
      setReason("")
      onChanged()
      const refreshed = await api(`/admin/listings/${productId}`)
      const refreshedData = await refreshed.json()
      if (refreshed.ok) setActions(refreshedData.actions || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-lg border p-5">
      <div className="mb-4">
        <h2 className="text-base font-semibold">Correct public information</h2>
        <p className="mt-1 text-xs text-ui-fg-subtle">
          Seller: {listing.seller_name} · Seller price/stock are read-only here.
        </p>
      </div>

      {error && (
        <div className="mb-3 rounded-md border border-ui-border-error p-3 text-sm text-ui-fg-error">
          {error}
        </div>
      )}
      {message && (
        <div className="mb-3 rounded-md border border-ui-border-success p-3 text-sm">
          {message}
        </div>
      )}

      <div className="space-y-4">
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">Product name</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="min-h-10 rounded-md border bg-ui-bg-field px-3"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">Category</span>
          <select
            value={categoryId}
            onChange={(event) => {
              setCategoryId(event.target.value)
              setAttributes({})
            }}
            className="min-h-10 rounded-md border bg-ui-bg-field px-3"
          >
            {templates.categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">Image URL</span>
          <input
            value={imageUrl}
            onChange={(event) => setImageUrl(event.target.value)}
            className="min-h-10 rounded-md border bg-ui-bg-field px-3"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">Short description</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="min-h-24 rounded-md border bg-ui-bg-field px-3 py-2"
          />
        </label>

        {category?.attributes.length ? (
          <fieldset className="rounded-lg border p-4">
            <legend className="px-1 text-sm font-medium">
              {category.label} details
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {category.attributes.map((key) => (
                <label key={key} className="flex flex-col gap-1.5 text-sm">
                  <span>{templates.attributes[key] || key}</span>
                  <input
                    value={attributes[key] || ""}
                    onChange={(event) =>
                      setAttributes((current) => ({
                        ...current,
                        [key]: event.target.value,
                      }))
                    }
                    className="min-h-9 rounded-md border bg-ui-bg-field px-3"
                  />
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}

        <div className="rounded-md bg-ui-bg-subtle p-3 text-xs text-ui-fg-subtle">
          <strong>Seller-owned:</strong> {listing.price_mode.replace("_", " ")}
          {listing.price_mode === "on_request"
            ? ""
            : ` · ₹${(listing.price_display_amount ?? listing.price_amount ?? 0).toLocaleString("en-IN")}`}
          . Editing public information does not change this.
        </div>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">Moderation note</span>
          <input
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Reason for correction or hiding"
            className="min-h-10 rounded-md border bg-ui-bg-field px-3"
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={saving || !title.trim()}
            onClick={() => void save()}
            className="min-h-10 rounded-md bg-ui-button-inverted px-4 text-sm font-medium text-ui-fg-on-inverted disabled:opacity-50"
          >
            Save public info
          </button>
          {listing.status === "published" ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void save("draft")}
              className="min-h-10 rounded-md border border-ui-border-error px-4 text-sm font-medium text-ui-fg-error disabled:opacity-50"
            >
              Hide listing
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => void save("published")}
              className="min-h-10 rounded-md border px-4 text-sm font-medium disabled:opacity-50"
            >
              Republish
            </button>
          )}
        </div>
      </div>

      <div className="mt-6 border-t pt-4">
        <h3 className="text-sm font-medium">Moderation history</h3>
        {!actions.length ? (
          <p className="mt-2 text-xs text-ui-fg-subtle">
            No moderation actions yet.
          </p>
        ) : (
          <ul className="mt-2 space-y-2 text-xs">
            {actions.map((action) => (
              <li key={action.id} className="rounded bg-ui-bg-subtle p-2">
                <strong>{action.action}</strong> by {action.admin_id}
                {action.reason ? ` — ${action.reason}` : ""}
                {action.created_at ? (
                  <div className="text-ui-fg-subtle">
                    {new Date(action.created_at).toLocaleString("en-IN")}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}