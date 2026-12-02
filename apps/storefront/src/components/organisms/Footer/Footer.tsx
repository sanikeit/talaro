import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { TalaroLogo } from "@/components/common/TalaroLogo"
import footerLinks from "@/data/footerLinks"

export function Footer() {
  return (
    <footer
      className="border-t border-border bg-surface text-ink"
      data-testid="footer"
    >
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-4" data-testid="footer-about">
            <TalaroLogo showSubtext />
            <p className="text-md text-ink-secondary max-w-sm leading-relaxed">
              Discover verified neighbourhood storefronts, browse real local inventory in INR,
              and reserve items for 24 hours without online checkout.
            </p>
            <div className="inline-flex items-center gap-2 rounded-pill border border-border bg-component-primary px-3 py-1 text-xs font-medium text-ink-secondary">
              <span>Zero middlemen</span>
              <span aria-hidden="true">·</span>
              <span>Pay directly in-store</span>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3" data-testid="footer-customer-services">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-secondary">
              Marketplace
            </h2>
            <nav className="flex flex-col gap-2.5" aria-label="Marketplace navigation">
              {footerLinks.customerServices.map(({ label, path }) => (
                <LocalizedClientLink
                  key={label}
                  href={path}
                  className="text-sm font-medium text-ink hover:text-accent-text transition-colors w-fit"
                  data-testid={`footer-link-${label.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  {label}
                </LocalizedClientLink>
              ))}
              <LocalizedClientLink
                href="/categories"
                className="text-sm font-medium text-ink hover:text-accent-text transition-colors w-fit"
              >
                All categories
              </LocalizedClientLink>
            </nav>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-secondary">
              How Talaro works
            </h2>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li>1. Search live inventory across verified local merchants</li>
              <li>2. Place a 24-hour courtesy hold with zero online payment</li>
              <li>3. Chat on WhatsApp or visit the shop counter to pick up</li>
            </ul>
          </div>
        </div>

        <div
          className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-border pt-6 text-xs text-ink-secondary"
          data-testid="footer-copyright"
        >
          <p>© 2026 Talaro. Built for local retail &amp; direct commerce.</p>
          <div className="flex items-center gap-4">
            <LocalizedClientLink href="/sellers" className="hover:text-ink transition-colors">
              Verified Shops
            </LocalizedClientLink>
            <LocalizedClientLink href="/become-a-seller" className="hover:text-ink transition-colors">
              Merchant Onboarding
            </LocalizedClientLink>
          </div>
        </div>
      </div>
    </footer>
  )
}
