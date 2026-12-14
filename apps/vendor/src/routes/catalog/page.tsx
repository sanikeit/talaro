/* eslint-disable react-refresh/only-export-components */
import { Link, useLoaderData } from "react-router-dom"
import { getAuthHeaders } from "@mercurjs/vendor"

export const config = { label: "Catalog", rank: 20 }
export const handle = { breadcrumb: "Catalog" }

declare const __BACKEND_URL__: string

type Listing = {
  offer_id: string
  product_id: string
  title: string
  description?: string | null
  image_url?: string | null
  status: string
  category?: { id?: string; label?: string } | string | null
  attributes?: Record<string, string>
  price_mode: "fixed" | "negotiable" | "starting_from" | "on_request"
  price_amount?: number | null
  display_price_amount?: number | null
}

export async function loader(): Promise<{ listings: Listing[] }> {
  const response = await fetch(`${__BACKEND_URL__}/vendor/listings`, {
    credentials: "omit",
    headers: await getAuthHeaders(),
  })
  if (!response.ok) {
    throw new Error(`Unable to load catalog (${response.status})`)
  }
  return response.json()
}

export default function CatalogPage() {
  const { listings } = useLoaderData() as { listings: Listing[] }

  return (
    <div className="p-6">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold">Catalog</h1>
          <p className="mt-1 max-w-2xl text-sm text-ui-fg-subtle">
            Products you have listed for local discovery. Keep availability
            current so buyers know what they can visit your shop to collect.
          </p>
        </div>
        <Link
          to="/listings"
          className="inline-flex min-h-10 items-center justify-center rounded-md bg-ui-button-inverted px-4 text-sm font-medium text-ui-button-inverted-fg"
        >
          Add product
        </Link>
      </div>

      {listings.length ? (
        <div className="overflow-hidden rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-ui-bg-subtle text-ui-fg-subtle">
              <tr>
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Price</th>
                <th className="px-4 py-3 font-medium">Public state</th>
                <th className="px-4 py-3 text-right font-medium">Stock</th>
              </tr>
            </thead>
            <tbody>
              {listings.map((listing) => (
                <tr key={listing.offer_id} className="border-b last:border-0">
                  <td className="px-4 py-4">
                    <div className="font-medium">{listing.title}</div>
                    {listing.description ? (
                      <div className="mt-1 line-clamp-1 max-w-xl text-xs text-ui-fg-subtle">
                        {listing.description}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-4 text-ui-fg-subtle">
                    {categoryLabel(listing.category)}
                  </td>
                  <td className="px-4 py-4">
                    <div>{displayPrice(listing)}</div>
                    <div className="mt-1 text-xs capitalize text-ui-fg-subtle">
                      {listing.price_mode.replace("_", " ")}
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={
                        listing.status === "published"
                          ? "rounded bg-ui-bg-success px-2 py-1 text-xs font-medium text-ui-fg-success"
                          : "rounded bg-ui-bg-subtle px-2 py-1 text-xs font-medium text-ui-fg-subtle"
                      }
                    >
                      {listing.status === "published" ? "Published" : "Hidden"}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <Link
                      to="/availability"
                      className="text-sm font-medium text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
                    >
                      Confirm stock
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <h2 className="text-sm font-medium">Your catalog is empty</h2>
          <p className="mt-1 text-sm text-ui-fg-subtle">
            Add a product manually or begin with a supplier product link.
          </p>
          <Link
            to="/listings"
            className="mt-4 inline-flex min-h-10 items-center rounded-md bg-ui-button-inverted px-4 text-sm font-medium text-ui-button-inverted-fg"
          >
            Add your first product
          </Link>
        </div>
      )}
    </div>
  )
}

function displayPrice(listing: Listing) {
  if (listing.price_mode === "on_request") return "Price on request"
  const amount = listing.display_price_amount ?? listing.price_amount
  if (amount === null || amount === undefined) return "Price not set"
  return `₹${amount.toLocaleString("en-IN")}`
}

function categoryLabel(category: Listing["category"]) {
  if (!category) return "General"
  if (typeof category === "string") return category
  return category.label || category.id || "General"
}

