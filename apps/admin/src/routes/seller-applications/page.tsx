/* eslint-disable react-refresh/only-export-components */
import { useEffect, useMemo, useState } from "react"
import { useLoaderData } from "react-router-dom"
import { getAuthHeaders } from "@mercurjs/admin"

export const config = { label: "Seller applications", rank: 20 }
export const handle = { breadcrumb: "Seller applications" }

declare const __BACKEND_URL__: string

type RequestStatus = "pending" | "approved" | "rejected"

type SellerRequest = {
  id: string
  business_name: string
  contact_name: string
  phone: string
  city: string
  pincode: string
  shop_front_photo_url: string
  bill_book_photo_url: string
  gstin?: string | null
  notes?: string | null
  status: RequestStatus
  created_at?: string
  reviewed_at?: string | null
  rejection_reason?: string | null
}

type RequestsResponse = {
  seller_requests: SellerRequest[]
  count: number
}

type ApprovalResponse = {
  invite: {
    code: string
    expires_at: string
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

async function getRequests(status: RequestStatus): Promise<RequestsResponse> {
  const response = await api(`/admin/seller-requests?status=${status}&limit=100`)
  const data = (await response.json()) as RequestsResponse & { message?: string }
  if (!response.ok) {
    throw new Error(data.message || `Unable to load applications (${response.status})`)
  }
  return data
}

export async function loader(): Promise<RequestsResponse> {
  return getRequests("pending")
}

export default function SellerApplicationsPage() {
  const initial = useLoaderData() as RequestsResponse
  const [status, setStatus] = useState<RequestStatus>("pending")
  const [requests, setRequests] = useState(initial.seller_requests)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(
    initial.seller_requests[0]?.id ?? null
  )
  const [invite, setInvite] = useState<ApprovalResponse["invite"] | null>(null)

  const selected = useMemo(
    () => requests.find((request) => request.id === selectedId) ?? null,
    [requests, selectedId]
  )

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError(null)
    setInvite(null)

    void getRequests(status)
      .then((data) => {
        if (!active) return
        setRequests(data.seller_requests)
        setSelectedId(data.seller_requests[0]?.id ?? null)
      })
      .catch((error) => {
        if (active) {
          setRequests([])
          setSelectedId(null)
          setLoadError(
            error instanceof Error ? error.message : "Unable to load applications"
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [status])

  const replaceRequest = (updated: SellerRequest) => {
    setRequests((current) => {
      if (status === "pending" && updated.status !== "pending") {
        return current.filter((request) => request.id !== updated.id)
      }
      return current.map((request) =>
        request.id === updated.id ? updated : request
      )
    })
    if (status === "pending" && updated.status !== "pending") {
      setSelectedId(null)
    }
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl font-semibold">Seller applications</h1>
          <p className="mt-1 max-w-3xl text-sm text-ui-fg-subtle">
            Review proof of a physical shop, then approve an invite or give the
            applicant a clear reason for rejection.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-ui-fg-subtle">Show</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as RequestStatus)}
            className="min-h-10 rounded-md border bg-ui-bg-field px-3"
          >
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </label>
      </div>

      {loadError ? (
        <Notice tone="error">{loadError}</Notice>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(420px,560px)]">
          <ApplicationList
            requests={requests}
            selectedId={selectedId}
            loading={loading}
            onSelect={setSelectedId}
          />
          {selected ? (
            <ApplicationDetail
              key={selected.id}
              request={selected}
              onUpdated={replaceRequest}
              onInvite={setInvite}
            />
          ) : (
            <EmptyState
              title={loading ? "Loading applications" : "No applications found"}
              description={
                status === "pending"
                  ? "New seller applications will appear here for review."
                  : `No ${status} applications are available.`
              }
            />
          )}
        </div>
      )}

      {invite ? <InviteBanner invite={invite} onClose={() => setInvite(null)} /> : null}
    </div>
  )
}

function ApplicationList({
  requests,
  selectedId,
  loading,
  onSelect,
}: {
  requests: SellerRequest[]
  selectedId: string | null
  loading: boolean
  onSelect: (id: string) => void
}) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <div className="flex items-center justify-between border-b bg-ui-bg-subtle px-4 py-3">
        <span className="text-sm font-medium">Applications</span>
        <span className="text-xs text-ui-fg-subtle">
          {loading ? "Refreshing…" : `${requests.length} shown`}
        </span>
      </div>
      <div className="divide-y">
        {requests.map((request) => (
          <button
            key={request.id}
            type="button"
            onClick={() => onSelect(request.id)}
            className={`w-full px-4 py-4 text-left hover:bg-ui-bg-base-hover ${
              selectedId === request.id ? "bg-ui-bg-base-hover" : ""
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-medium">{request.business_name}</div>
                <div className="mt-1 text-sm text-ui-fg-subtle">
                  {request.contact_name} · {request.city}, {request.pincode}
                </div>
              </div>
              <StatusPill status={request.status} />
            </div>
            <div className="mt-2 text-xs text-ui-fg-subtle">
              {request.phone}
              {request.created_at
                ? ` · ${new Date(request.created_at).toLocaleDateString("en-IN")}`
                : ""}
            </div>
          </button>
        ))}
        {!loading && !requests.length ? (
          <div className="px-4 py-10 text-center text-sm text-ui-fg-subtle">
            Nothing to review in this status.
          </div>
        ) : null}
      </div>
    </div>
  )
}

function ApplicationDetail({
  request,
  onUpdated,
  onInvite,
}: {
  request: SellerRequest
  onUpdated: (request: SellerRequest) => void
  onInvite: (invite: ApprovalResponse["invite"]) => void
}) {
  const [rejectionReason, setRejectionReason] = useState("")
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const approve = async () => {
    setBusy("approve")
    setError(null)
    setMessage(null)
    try {
      const response = await api(`/admin/seller-requests/${request.id}/approve`, {
        method: "POST",
      })
      const data = (await response.json()) as {
        seller_request?: SellerRequest
        invite?: ApprovalResponse["invite"]
        message?: string
      }
      if (!response.ok || !data.seller_request || !data.invite) {
        throw new Error(data.message || "Could not approve this application")
      }
      onUpdated(data.seller_request)
      onInvite(data.invite)
      setMessage("Application approved. Give the invite code to the seller securely.")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not approve application")
    } finally {
      setBusy(null)
    }
  }

  const reject = async () => {
    if (rejectionReason.trim().length < 5) {
      setError("Enter a rejection reason with at least 5 characters.")
      return
    }
    setBusy("reject")
    setError(null)
    setMessage(null)
    try {
      const response = await api(`/admin/seller-requests/${request.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rejection_reason: rejectionReason.trim() }),
      })
      const data = (await response.json()) as {
        seller_request?: SellerRequest
        message?: string
      }
      if (!response.ok || !data.seller_request) {
        throw new Error(data.message || "Could not reject this application")
      }
      onUpdated(data.seller_request)
      setMessage("Application rejected.")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reject application")
    } finally {
      setBusy(null)
    }
  }

  const actionable = request.status === "pending"

  return (
    <div className="rounded-lg border p-5">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold">{request.business_name}</h2>
          <p className="mt-1 text-sm text-ui-fg-subtle">
            {request.contact_name} · {request.phone}
          </p>
        </div>
        <StatusPill status={request.status} />
      </div>

      {error ? <Notice tone="error">{error}</Notice> : null}
      {message ? <Notice tone="success">{message}</Notice> : null}

      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <Definition label="Location" value={`${request.city}, ${request.pincode}`} />
        <Definition label="GSTIN" value={request.gstin || "Not supplied"} />
        <Definition label="Notes" value={request.notes || "No notes supplied"} wide />
        {request.reviewed_at ? (
          <Definition
            label="Reviewed"
            value={new Date(request.reviewed_at).toLocaleString("en-IN")}
          />
        ) : null}
        {request.rejection_reason ? (
          <Definition label="Rejection reason" value={request.rejection_reason} wide />
        ) : null}
      </dl>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <ProofLink href={request.shop_front_photo_url} label="Open shop-front proof" />
        <ProofLink href={request.bill_book_photo_url} label="Open bill-book proof" />
      </div>

      {actionable ? (
        <div className="mt-6 border-t pt-5">
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => void approve()}
              disabled={busy !== null}
              className="min-h-10 rounded-md bg-ui-button-inverted px-4 text-sm font-medium text-ui-button-inverted-fg disabled:opacity-50"
            >
              {busy === "approve" ? "Approving…" : "Approve and create invite"}
            </button>
            <button
              type="button"
              onClick={() => void reject()}
              disabled={busy !== null}
              className="min-h-10 rounded-md border px-4 text-sm font-medium hover:bg-ui-bg-base-hover disabled:opacity-50"
            >
              {busy === "reject" ? "Rejecting…" : "Reject"}
            </button>
          </div>
          <label className="mt-4 flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Reason if rejecting</span>
            <textarea
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              className="min-h-20 rounded-md border bg-ui-bg-field px-3 py-2"
              placeholder="Explain what the applicant needs to correct."
            />
          </label>
        </div>
      ) : null}
    </div>
  )
}

function InviteBanner({
  invite,
  onClose,
}: {
  invite: ApprovalResponse["invite"]
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(invite.code)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="fixed bottom-6 right-6 z-50 w-[min(28rem,calc(100vw-3rem))] rounded-lg border border-ui-border-success bg-ui-bg-base p-4 shadow-elevation-flyout">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-sm font-semibold">Seller invite created</div>
          <p className="mt-1 text-sm text-ui-fg-subtle">
            Share this single-use code securely. It expires on{" "}
            {new Date(invite.expires_at).toLocaleDateString("en-IN")}.
          </p>
        </div>
        <button type="button" onClick={onClose} className="text-ui-fg-subtle">
          Close
        </button>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto rounded bg-ui-bg-subtle px-3 py-2 text-sm">
          {invite.code}
        </code>
        <button
          type="button"
          onClick={() => void copy()}
          className="min-h-9 rounded-md border px-3 text-sm font-medium hover:bg-ui-bg-base-hover"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  )
}

function Definition({
  label,
  value,
  wide = false,
}: {
  label: string
  value: string
  wide?: boolean
}) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <dt className="text-xs font-medium uppercase tracking-wide text-ui-fg-subtle">
        {label}
      </dt>
      <dd className="mt-1 whitespace-pre-wrap text-ui-fg-base">{value}</dd>
    </div>
  )
}

function ProofLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="flex min-h-10 items-center justify-center rounded-md border px-3 text-sm font-medium hover:bg-ui-bg-base-hover"
    >
      {label}
    </a>
  )
}

function StatusPill({ status }: { status: RequestStatus }) {
  const tone =
    status === "approved"
      ? "bg-ui-bg-success text-ui-fg-success"
      : status === "rejected"
        ? "bg-ui-bg-error text-ui-fg-error"
        : "bg-ui-bg-subtle text-ui-fg-subtle"

  return <span className={`rounded px-2 py-1 text-xs font-medium ${tone}`}>{status}</span>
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

function EmptyState({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div className="rounded-lg border border-dashed p-8 text-center">
      <h2 className="text-sm font-medium">{title}</h2>
      <p className="mt-1 text-sm text-ui-fg-subtle">{description}</p>
    </div>
  )
}
