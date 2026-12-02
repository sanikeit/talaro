import type { Metadata } from "next";
import { ArrowRight, Store } from "lucide-react";
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink";
import { SellerRequestForm } from "@/components/sellers/seller-request-form";

export const metadata: Metadata = {
  title: "Become a Seller",
  description: "Apply to list your physical shop or wholesale catalog on Talaro.",
};

const ONBOARDING_STEPS = [
  {
    step: "01",
    title: "Submit verification",
    description:
      "Share your shop details, storefront photo, and bill book proof so our team can verify your physical counter.",
  },
  {
    step: "02",
    title: "Get your invite code",
    description:
      "Once approved, receive a single-use seller registration link and invite code directly over WhatsApp or email.",
  },
  {
    step: "03",
    title: "Receive direct enquiries",
    description:
      "List stock in INR, accept 24-hour courtesy holds, and answer local buyers right on WhatsApp.",
  },
];

export default function BecomeASellerPage() {
  return (
    <main className="talaro-page flex-1 pb-16">
      <section className="talaro-hero py-12 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center space-y-4">
          <span className="talaro-eyebrow">
            <Store size={14} aria-hidden="true" />
            <span>Merchant Onboarding</span>
          </span>
          <h1 className="heading-xl text-ink">
            Put your shop&apos;s live shelf{" "}
            <span className="font-editorial italic font-normal text-accent">
              within reach.
            </span>
          </h1>
          <p className="text-base sm:text-lg text-ink-secondary max-w-2xl mx-auto leading-relaxed">
            Talaro connects verified local retail shops and suppliers directly with neighbourhood buyers over WhatsApp—with zero platform commissions.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 sm:px-6 pt-10 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {ONBOARDING_STEPS.map((item) => (
            <div key={item.step} className="talaro-card p-6 space-y-2">
              <span className="font-editorial text-3xl text-accent block leading-none">
                {item.step}
              </span>
              <h2 className="heading-sm text-ink">{item.title}</h2>
              <p className="text-md text-ink-secondary leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>

        <SellerRequestForm />

        <div className="talaro-card p-8 text-center flex flex-col items-center">
          <h2 className="heading-sm text-ink mb-2">Want to see live storefronts first?</h2>
          <p className="text-md text-ink-secondary mb-6 max-w-xl">
            Explore how existing merchants present their shops and products on Talaro.
          </p>
          <LocalizedClientLink href="/sellers" className="talaro-secondary-action">
            <span>Browse Existing Storefronts</span>
            <ArrowRight size={15} aria-hidden="true" />
          </LocalizedClientLink>
        </div>
      </div>
    </main>
  );
}
