import { Suspense } from "react";
import type { Metadata } from "next";
import { ArrowRight, Clock, MessageCircle, ShieldCheck, Store } from "lucide-react";
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink";
import { HomeSearchBar } from "@/components/home/home-search-bar";
import {
  FeaturedLocalShops,
  FeaturedShopsSkeleton,
} from "@/components/home/featured-local-shops";
import { ResilientImage } from "@/components/common/ResilientImage";

export const metadata: Metadata = {
  title: "Verified local suppliers near you",
  description:
    "Discover verified local shops and suppliers across every category. Place 24-hour courtesy holds or connect directly on WhatsApp.",
};

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Search real shelf stock",
    description:
      "Filter verified shops by product name, city, or pincode. Every listing shows transparent INR pricing directly from the merchant.",
  },
  {
    step: "02",
    title: "Lock a 24-hour courtesy hold",
    description:
      "Reserve an item before stepping out with just your name and phone number—no online checkout, no advance card fees.",
  },
  {
    step: "03",
    title: "Chat on WhatsApp & pick up",
    description:
      "Confirm size, color, or pickup timing straight with the shopkeeper on WhatsApp and pay right at the counter.",
  },
];

export default function Home() {
  const platform = process.env.NEXT_PUBLIC_PLATFORM_NAME || "Talaro";

  return (
    <main className="talaro-page flex-1 pb-20">
      {/* Asymmetric Editorial Hero */}
      <section className="talaro-hero py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="talaro-eyebrow">
                <Store size={14} aria-hidden="true" />
                <span>Local Commerce · Direct WhatsApp · 24h Hold</span>
              </div>

              <h1 className="display-md text-ink">
                Find what&apos;s in stock{" "}
                <span className="font-editorial italic font-normal text-accent">
                  down the street.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-ink-secondary max-w-xl leading-relaxed">
                {platform} connects you straight to verified local shops and wholesalers.
                Check real stock in INR, place a 24-hour courtesy hold, and deal directly on WhatsApp.
              </p>

              <HomeSearchBar />
            </div>

            {/* Editorial Visual Bento */}
            <div className="lg:col-span-5">
              <div className="talaro-card p-3 sm:p-4 relative">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-card bg-component-primary">
                  <ResilientImage
                    src="/images/hero/Image.jpg"
                    alt="Curated footwear and retail inventory from local shops"
                    priority
                    className="h-full w-full object-cover"
                    fallback={
                      <div className="h-full w-full bg-gradient-to-br from-[#e7dfd3] to-[#d6cbb9] dark:from-[#26221c] dark:to-[#191815]" />
                    }
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent"
                  />

                  <div className="absolute inset-x-4 bottom-4 flex flex-col gap-2 text-white">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-pill bg-black/55 backdrop-blur-md px-3 py-1 text-xs font-medium border border-white/15">
                        <Clock size={12} aria-hidden="true" />
                        <span>24h Courtesy Hold Pass</span>
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-pill bg-[#15803d]/90 px-2.5 py-1 text-[11px] font-semibold">
                        <ShieldCheck size={12} aria-hidden="true" />
                        <span>Pay In-Store</span>
                      </span>
                    </div>
                    <p className="text-sm font-medium text-white/95">
                      Reserve from verified counters near you—zero online payment risk.
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <LocalizedClientLink
                    href="/sellers"
                    className="rounded-utility border border-border bg-component-primary px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-ink hover:bg-component-primary-hover transition-colors"
                  >
                    <span>Browse Sellers</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </LocalizedClientLink>
                  <LocalizedClientLink
                    href="/become-a-seller"
                    className="rounded-utility border border-border bg-component-primary px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-ink hover:bg-component-primary-hover transition-colors"
                  >
                    <span>List Your Shop</span>
                    <MessageCircle size={14} aria-hidden="true" className="text-[var(--whatsapp)]" />
                  </LocalizedClientLink>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Featured Shops & Inventory */}
      <div className="py-14 sm:py-16">
        <Suspense fallback={<FeaturedShopsSkeleton />}>
          <FeaturedLocalShops />
        </Suspense>
      </div>

      {/* 3-Step Editorial Blueprint */}
      <section aria-labelledby="how-talaro-works" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-16">
        <div className="talaro-card p-6 sm:p-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-6 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-text mb-1.5">
                How It Works
              </p>
              <h2 id="how-talaro-works" className="heading-lg text-ink">
                Built for local trust, not warehouse middlemen.
              </h2>
            </div>
            <span className="text-xs font-medium text-ink-secondary">
              INR pricing · Direct merchant contact
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {WORKFLOW_STEPS.map((item) => (
              <div key={item.step} className="space-y-2.5">
                <span className="font-editorial text-4xl leading-none text-accent block">
                  {item.step}
                </span>
                <h3 className="heading-sm text-ink">{item.title}</h3>
                <p className="text-md text-ink-secondary leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Merchant Onboarding Invitation */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-card border border-border bg-action text-action-on-primary p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 shadow-card">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-pill border border-current/20 px-3 py-1 text-xs font-semibold uppercase tracking-wider opacity-90">
              For Shopkeepers &amp; Suppliers
            </span>
            <h2 className="heading-lg">
              Own a local store? Put your live counter online in minutes.
            </h2>
            <p className="text-md opacity-80 leading-relaxed">
              Publish your inventory in INR, accept 24-hour walk-in hold requests, and receive buyer inquiries straight on your shop WhatsApp—with zero platform commissions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <LocalizedClientLink
              href="/become-a-seller"
              className="talaro-accent-action px-6 py-3"
            >
              <span>Apply as a Verified Seller</span>
              <ArrowRight size={16} aria-hidden="true" />
            </LocalizedClientLink>
          </div>
        </div>
      </section>
    </main>
  );
}
