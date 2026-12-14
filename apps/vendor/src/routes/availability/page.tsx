/* eslint-disable react-refresh/only-export-components */
import { useState } from "react"
import { getAuthHeaders } from "@mercurjs/vendor"
import { useLoaderData, useRevalidator } from "react-router-dom"

type AvailabilityRow = {
  offer_id: string
  title?: string
  state: "green" | "yellow" | "red"
  last_confirmed_at: string | null
  report_count: number
}

declare const __BACKEND_URL__: string

export const config = {
  label: "Stock confirmation",
  rank: 30,
}

export const handle = { breadcrumb: "Stock confirmation" }

const labels: Record<AvailabilityRow["state"], string> = {
  green: "Confirmed",
  yellow: "Confirmation needed",
  red: "Unconfirmed",
}

export async function loader(): Promise<{ availability: AvailabilityRow[] }> {
  const response = await fetch(`${__BACKEND_URL__}/vendor/availability`, {
    headers: await getAuthHeaders(),
    credentials: "omit",
  })
  if (!response.ok) {
    throw new Error(`Unable to load availability (${response.status})`)
  }
  return response.json()
}

export default function AvailabilityPage() {
  const { availability: rows } = useLoaderData() as {
    availability: AvailabilityRow[]
  }
  const revalidator = useRevalidator()
  const [busyOffer, setBusyOffer] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const confirm = async (offerId: string) => {
    setBusyOffer(offerId)
    setError(null)
    try {
      const response = await fetch(`${__BACKEND_URL__}/vendor/availability`, {
        method: "POST",
        credentials: "omit",
        headers: {
          "Content-Type": "application/json",
          ...(await getAuthHeaders()),
        },
        body: JSON.stringify({ offer_id: offerId }),
      })
      if (!response.ok) throw new Error(`Unable to confirm availability (${response.status})`)
      revalidator.revalidate()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to confirm availability")
    } finally {
      setBusyOffer(null)
    }
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold">Stock confirmation</h1>
        <p className="mt-1 max-w-2xl text-sm text-ui-fg-subtle">
          Confirm products you still have so buyers can trust your listings.
          Yellow means confirmation is needed; red means availability is unconfirmed.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-ui-border-error bg-ui-bg-base-error p-3 text-sm text-ui-fg-error">
          {error}
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-ui-fg-subtle">
          No availability records yet. Confirm an offer to start its freshness timeline.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-ui-bg-subtle text-ui-fg-subtle">
              <tr>
                <th className="px-4 py-3 font-medium">Offer</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Last confirmed</th>
                <th className="px-4 py-3 font-medium">Buyer reports</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.offer_id} className="border-b last:border-0">
                  <td className="px-4 py-3">
                    <div className="font-medium">{row.title || row.offer_id}</div>
                    <div className="font-mono text-xs text-ui-fg-subtle">{row.offer_id}</div>
                  </td>
                  <td className="px-4 py-3">{labels[row.state]}</td>
                  <td className="px-4 py-3 text-ui-fg-subtle">
                    {row.last_confirmed_at
                      ? new Date(row.last_confirmed_at).toLocaleDateString("en-IN")
                      : "Never"}
                  </td>
                  <td className="px-4 py-3">{row.report_count}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void confirm(row.offer_id)}
                      disabled={busyOffer === row.offer_id}
                      className="inline-flex min-h-9 items-center gap-2 rounded-md border bg-ui-bg-base px-3 text-sm font-medium hover:bg-ui-bg-base-hover disabled:opacity-50"
                    >
                      {busyOffer === row.offer_id ? "Confirming…" : "Still available"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
