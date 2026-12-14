/* eslint-disable react-refresh/only-export-components */
import { useMemo, useState } from "react"
import { useLoaderData, useRevalidator } from "react-router-dom"
import { getAuthHeaders } from "@mercurjs/vendor"

export const config = { label: "Holds", rank: 35 }
export const handle = { breadcrumb: "Courtesy holds" }

declare const __BACKEND_URL__: string

type HoldStatus =
  | "requested"
  | "confirmed"
  | "rejected"
  | "cancelled"
  | "expired"
  | "picked_up"

type Hold = {
  id: string
  token: string
  status: HoldStatus
  requested_at: string
  responded_at?: string | null
  expires_at?: string | null
  buyer_name: string
  buyer_phone: string
  rejection_reason?: string | null
  product: {
    title: string
    thumbnail?: string | null
    price?: number | null
    currency: string
  }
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

export async function loader(): Promise<{ holds: Hold[] }> {
  const response = await api("/vendor/holds")
  if (!response.ok) {
    throw new Error(`Unable to load holds (${response.status})`)
  }
  return response.json()
}

const labels: Record<HoldStatus, string> = {
  requested: "Needs a response",
  confirmed: "Confirmed",
  rejected: "Rejected",
  cancelled: "Cancelled by buyer",
  expired: "Expired",
  picked_up: "Picked up",
}

export default function HoldsPage() {
  const { holds } = useLoaderData() as { holds: Hold[] }
  const revalidator = useRevalidator()
  const [filter, setFilter] = useState<"active" | HoldStatus | "all">("active")
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const visible = useMemo(
    () =>
      holds.filter((hold) => {
        if (filter === "all") return true
        if (filter === "active") {
          return hold.status === "requested" || hold.status === "confirmed"
        }
        return hold.status === filter
      }),
    [filter, holds]
  )

  const transition = async (
    hold: Hold,
    action: "confirm" | "reject" | "pickup"
  ) => {
    setBusyId(hold.id)
    setError(null)
    setMessage(null)
    try {
      const reason =
        action === "reject"
          ? window.prompt("Why cannot this item be held?")?.trim()
          : undefined

      if (action === "reject" && !reason) {
        return
      }

      const response = await api(`/vendor/holds/${hold.id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: reason ? JSON.stringify({ reason }) : undefined,
      })
      const data = (await response.json()) as { message?: string }
      if (!response.ok) {
        throw new Error(data.message || `Could not ${action} this hold`)
      }
      setMessage(
        action === "confirm"
          ? "Hold confirmed for 24 hours."
          : action === "reject"
            ? "Hold rejected."
            : "Marked as picked up."
      )
      revalidator.revalidate()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update hold")
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl font-semibold">Courtesy holds</h1>
          <p className="mt-1 max-w-2xl text-sm text-ui-fg-subtle">
            Respond to local buyers before they travel to your shop. Confirmed
            holds remain active for 24 hours from your confirmation.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-ui-fg-subtle">Show</span>
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value as typeof filter)}
            className="min-h-10 rounded-md border bg-ui-bg-field px-3"
          >
            <option value="active">Active</option>
            <option value="requested">Needs a response</option>
            <option value="confirmed">Confirmed</option>
            <option value="picked_up">Picked up</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
            <option value="expired">Expired</option>
            <option value="all">All holds</option>
          </select>
        </label>
      </div>

      {error ? <Notice tone="error">{error}</Notice> : null}
      {message ? <Notice tone="success">{message}</Notice> : null}

      {visible.length ? (
        <div className="overflow-hidden rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-ui-bg-subtle text-ui-fg-subtle">
              <tr>
                <th className="px-4 py-3 font-medium">Buyer and item</th>
                <th className="px-4 py-3 font-medium">Requested</th>
                <th className="px-4 py-3 font-medium">State</th>
                <th className="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((hold) => (
                <tr key={hold.id} className="border-b last:border-0">
                  <td className="px-4 py-4">
                    <div className="font-medium">{hold.product.title}</div>
                    <div className="mt-1 text-ui-fg-subtle">
                      {hold.buyer_name} · {hold.buyer_phone}
                    </div>
                    <div className="mt-1 text-xs text-ui-fg-subtle">
                      {hold.product.price === null || hold.product.price === undefined
                        ? "Price on request"
                        : `₹${hold.product.price.toLocaleString("en-IN")}`}
                    </div>
                  </td>
                  <td className="px-4 py-4 text-ui-fg-subtle">
                    <div>{new Date(hold.requested_at).toLocaleString("en-IN")}</div>
                    {hold.expires_at ? (
                      <div className="mt-1 text-xs">
                        Expires {new Date(hold.expires_at).toLocaleString("en-IN")}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-4">
                    <StatusPill status={hold.status} />
                    {hold.rejection_reason ? (
                      <div className="mt-1 max-w-48 text-xs text-ui-fg-subtle">
                        {hold.rejection_reason}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-4 text-right">
                    <HoldActions
                      hold={hold}
                      busy={busyId === hold.id}
                      onTransition={transition}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <h2 className="text-sm font-medium">No holds in this view</h2>
          <p className="mt-1 text-sm text-ui-fg-subtle">
            New courtesy-hold requests will appear here.
          </p>
        </div>
      )}
    </div>
  )
}

function HoldActions({
  hold,
  busy,
  onTransition,
}: {
  hold: Hold
  busy: boolean
  onTransition: (hold: Hold, action: "confirm" | "reject" | "pickup") => void
}) {
  if (hold.status === "requested") {
    return (
      <div className="flex justify-end gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => onTransition(hold, "reject")}
          className="min-h-9 rounded-md border px-3 text-sm font-medium hover:bg-ui-bg-base-hover disabled:opacity-50"
        >
          Reject
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onTransition(hold, "confirm")}
          className="min-h-9 rounded-md bg-ui-button-inverted px-3 text-sm font-medium text-ui-button-inverted-fg disabled:opacity-50"
        >
          {busy ? "Updating…" : "Confirm"}
        </button>
      </div>
    )
  }

  if (hold.status === "confirmed") {
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => onTransition(hold, "pickup")}
        className="min-h-9 rounded-md bg-ui-button-inverted px-3 text-sm font-medium text-ui-button-inverted-fg disabled:opacity-50"
      >
        {busy ? "Updating…" : "Mark picked up"}
      </button>
    )
  }

  return <span className="text-xs text-ui-fg-subtle">{labels[hold.status]}</span>
}

function StatusPill({ status }: { status: HoldStatus }) {
  const tone =
    status === "confirmed" || status === "picked_up"
      ? "bg-ui-bg-success text-ui-fg-success"
      : status === "requested"
        ? "bg-ui-bg-subtle text-ui-fg-base"
        : status === "rejected"
          ? "bg-ui-bg-error text-ui-fg-error"
          : "bg-ui-bg-subtle text-ui-fg-subtle"

  return <span className={`rounded px-2 py-1 text-xs font-medium ${tone}`}>{labels[status]}</span>
}

function Notice({
  children,
  tone,
}: {
  children: React.ReactNode
  tone: "error" | "success"
}) {
  return (
    <div
      className={`mb-4 rounded-md border p-3 text-sm ${
        tone === "error"
          ? "border-ui-border-error text-ui-fg-error"
          : "border-ui-border-success text-ui-fg-success"
      }`}
    >
      {children}
    </div>
  )
}

