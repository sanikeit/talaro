import Link from "next/link";
import { Metadata } from "next";
import { SellerRequestForm } from "@/components/sellers/seller-request-form";

export const metadata: Metadata = {
  title: "Become a Seller",
  description: "Apply to become a verified seller on Talaro.",
};

export default function BecomeASellerPage() {
  return (
    <div className="talaro-page min-h-full">
      <div className="container mx-auto max-w-4xl px-4 py-12">
      <div className="text-center mb-12">
        <span className="talaro-eyebrow">
          Seller Onboarding
        </span>
        <h1 className="heading-lg text-primary mt-4 mb-3">
          Sell to Thousands of Local Buyers
        </h1>
        <p className="heading-sm text-secondary max-w-2xl mx-auto">
          Talaro connects verified local shops and suppliers directly with buyers and businesses across every category via WhatsApp.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <div className="talaro-card">
          <div className="talaro-icon-box mb-4 font-semibold">
            1
          </div>
          <h3 className="heading-sm text-primary mb-2">
            Submit Verification
          </h3>
          <p className="text-md text-secondary">
            Submit your business name, contact info, storefront photo, and bill book proof for admin verification.
          </p>
        </div>

        <div className="talaro-card">
          <div className="talaro-icon-box mb-4 font-semibold">
            2
          </div>
          <h3 className="heading-sm text-primary mb-2">
            Receive Invite Code
          </h3>
          <p className="text-md text-secondary">
            Once approved by our team, you receive a single-use registration invite code via SMS or email.
          </p>
        </div>

        <div className="talaro-card">
          <div className="talaro-icon-box mb-4 font-semibold">
            3
          </div>
          <h3 className="heading-sm text-primary mb-2">
            Start Selling Direct
          </h3>
          <p className="text-md text-secondary">
            List your inventory in INR. Buyers find your shop and message you directly on WhatsApp for orders.
          </p>
        </div>
      </div>

      {/* Seller Application Form */}
      <div className="mb-12">
        <SellerRequestForm />
      </div>

      <div className="rounded-md border border-primary bg-component-secondary p-8 text-center">
        <h2 className="heading-sm text-primary mb-2">
          Want to explore first?
        </h2>
        <p className="text-md text-secondary mb-6 max-w-xl mx-auto">
          See how other verified suppliers showcase their shops and products on Talaro.
        </p>
        <Link
          href="/sellers"
          className="talaro-secondary-action"
        >
          Browse Existing Sellers
        </Link>
      </div>
      </div>
    </div>
  );
}
