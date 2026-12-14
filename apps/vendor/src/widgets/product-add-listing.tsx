import { Link } from "react-router-dom"
import { defineWidgetConfig } from "@mercurjs/dashboard-sdk"

export const config = defineWidgetConfig({
  zone: "product.list.before",
})

export default function ProductAddListing() {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-ui-bg-base p-4">
      <div>
        <h2 className="text-sm font-semibold">Add a product</h2>
        <p className="mt-1 text-sm text-ui-fg-subtle">
          Add one manually or start from a supplier link, then review the details before publishing.
        </p>
      </div>
      <Link
        to="/listings"
        className="inline-flex min-h-10 items-center rounded-md bg-ui-button-inverted px-4 text-sm font-medium text-ui-fg-on-inverted hover:opacity-90"
      >
        Add product
      </Link>
    </div>
  )
}
