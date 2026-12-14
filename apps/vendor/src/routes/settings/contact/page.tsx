/* eslint-disable react-refresh/only-export-components */
import { useState } from "react"
import { useLoaderData } from "react-router-dom"
import { getAuthHeaders } from "@mercurjs/vendor"

export const config = { label: "Contact", rank: 40 }
export const handle = { breadcrumb: "Contact" }

declare const __BACKEND_URL__: string

type Seller = {
  phone?: string | null
  metadata?: { whatsapp_phone?: string | null } | null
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

export async function loader() {
  const response = await api("/vendor/sellers/me")
  if (!response.ok) throw new Error("Unable to load seller profile")
  return response.json()
}

export default function ContactSettingsPage() {
  const { seller } = useLoaderData() as { seller: Seller }
  const [phone, setPhone] = useState(seller.phone || "")
  const [whatsapp, setWhatsapp] = useState(
    seller.metadata?.whatsapp_phone || ""
  )
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setMessage(null)
    try {
      const response = await api("/vendor/sellers/me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: phone.trim() || null,
          metadata: {
            ...(seller.metadata || {}),
            whatsapp_phone: whatsapp.trim() || null,
          },
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || "Could not save contact")
      setMessage("Contact details saved. WhatsApp links now use this number.")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save contact")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold">Contact details</h1>
        <p className="mt-1 max-w-2xl text-sm text-ui-fg-subtle">
          WhatsApp is stored once on your seller profile. Buyers use this number
          for every product—there is no per-product WhatsApp field.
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

      <form onSubmit={save} className="max-w-lg space-y-4">
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">Shop phone</span>
          <input
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            className="min-h-10 rounded-md border bg-ui-bg-field px-3"
            placeholder="+91 98765 43210"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">WhatsApp number</span>
          <input
            value={whatsapp}
            onChange={(event) => setWhatsapp(event.target.value)}
            className="min-h-10 rounded-md border bg-ui-bg-field px-3"
            placeholder="+91 98765 43210"
          />
          <span className="text-xs text-ui-fg-subtle">
            Leave blank to use the shop phone.
          </span>
        </label>
        <button
          type="submit"
          disabled={saving}
          className="min-h-10 rounded-md bg-ui-button-inverted px-5 text-sm font-medium text-ui-fg-on-inverted disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save contact"}
        </button>
      </form>
    </div>
  )
}