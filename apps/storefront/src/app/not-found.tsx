import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { ArrowLeft, Store } from "lucide-react"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "404 — Page Not Found",
  description: "The requested page could not be found.",
}

export default function NotFound() {
  return (
    <main className="talaro-page min-h-[70vh] flex items-center justify-center px-4 py-16">
      <div className="talaro-card max-w-md w-full p-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-text mb-2">
          404 · Not Found
        </p>
        <h1 className="heading-lg text-ink mb-2">Page not found</h1>
        <p className="text-md text-ink-secondary mb-6">
          That shop link or catalog route doesn&apos;t exist anymore. Jump back to discover verified local shops.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <LocalizedClientLink href="/" className="talaro-primary-action">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back to Home</span>
          </LocalizedClientLink>
          <LocalizedClientLink href="/sellers" className="talaro-secondary-action">
            <Store size={16} aria-hidden="true" />
            <span>Browse Shops</span>
          </LocalizedClientLink>
        </div>
      </div>
    </main>
  )
}
