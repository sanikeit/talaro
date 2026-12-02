import { MapPin, Phone, ShieldCheck, ArrowUpRight, MessageCircle } from "lucide-react";
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink";
import { ResilientImage, SellerMonogram } from "@/components/common/ResilientImage";
import { buildWhatsAppLink } from "@/lib/whatsapp";

export interface SellerData {
  id: string;
  name: string;
  handle: string;
  description: string | null;
  logo: string | null;
  banner: string | null;
  city: string | null;
  pincode: string | null;
  phone: string | null;
  whatsapp_phone: string | null;
  delivery_available?: boolean;
  verification_tier?: string;
  created_at?: string;
}

interface SellerCardProps {
  seller: SellerData;
}

export function SellerCard({ seller }: SellerCardProps) {
  const phone = seller.whatsapp_phone || seller.phone;
  const whatsappUrl = phone ? buildWhatsAppLink(phone) : null;

  const tier = (seller.verification_tier || "LISTED").toUpperCase();
  const isVerified = tier === "VERIFIED";
  const badgeLabel = isVerified
    ? "Verified Shop"
    : tier === "INCOMPLETE"
    ? "Active Profile"
    : tier === "STALE"
    ? "Check Stock"
    : "Listed";

  const locationText = seller.city
    ? `${seller.city}${seller.pincode ? `, ${seller.pincode}` : ""}`
    : "Location shared on enquiry";

  return (
    <article className="talaro-card talaro-card-interactive group overflow-hidden flex flex-col justify-between">
      <div>
        {/* Atmospheric Storefront Banner */}
        <div className="relative h-28 w-full overflow-hidden bg-gradient-to-br from-[#e7dfd3] via-[#f0ebe1] to-[#dfd3c1] dark:from-[#26221c] dark:via-[#1e1b17] dark:to-[#2e261f]">
          <ResilientImage
            src={seller.banner}
            alt={`${seller.name} storefront banner`}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            fallback={
              <div
                aria-hidden="true"
                className="h-full w-full opacity-60 bg-[radial-gradient(circle_at_25%_20%,rgba(194,65,12,0.18),transparent_60%)]"
              />
            }
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent"
          />

          <span
            className={`absolute top-3 right-3 inline-flex items-center gap-1 rounded-pill px-2.5 py-1 text-[11px] font-semibold backdrop-blur-sm ${
              isVerified
                ? "bg-verified-bg/95 text-verified border border-transparent"
                : "bg-surface/90 text-ink border border-border"
            }`}
          >
            {isVerified && <ShieldCheck size={12} aria-hidden="true" />}
            <span>{badgeLabel}</span>
          </span>
        </div>

        {/* Overlapping Avatar & Identity */}
        <div className="px-5 pb-4">
          <div className="-mt-7 mb-3 flex items-end justify-between gap-3 relative z-10">
            <div className="h-14 w-14 overflow-hidden rounded-card border-2 border-surface bg-surface shadow-card shrink-0">
              <ResilientImage
                src={seller.logo}
                alt={`${seller.name} logo`}
                width={56}
                height={56}
                className="h-full w-full object-cover"
                fallback={<SellerMonogram name={seller.name} textClassName="text-base" />}
              />
            </div>

            <div className="flex items-center gap-1 text-xs text-ink-secondary pb-0.5 min-w-0">
              <MapPin size={13} aria-hidden="true" className="shrink-0 text-accent-text" />
              <span className="truncate">{locationText}</span>
            </div>
          </div>

          <h3 className="heading-sm text-ink truncate">
            <LocalizedClientLink
              href={`/s/${seller.handle}`}
              className="hover:text-accent-text transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-xs"
            >
              {seller.name}
            </LocalizedClientLink>
          </h3>

          <p className="mt-1.5 text-md text-ink-secondary line-clamp-2 min-h-[2.75rem]">
            {seller.description ||
              `Browse live local stock and connect directly with ${seller.name}.`}
          </p>
        </div>
      </div>

      {/* Clean Action Footer */}
      <div className="border-t border-border px-5 py-3.5 flex items-center gap-2 bg-component-primary/50">
        <LocalizedClientLink
          href={`/s/${seller.handle}`}
          className="flex-1 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-utility bg-action px-3.5 py-2 text-xs font-semibold text-action-on-primary hover:bg-action-hover transition-colors"
        >
          <span>Visit Shopfront</span>
          <ArrowUpRight size={14} aria-hidden="true" />
        </LocalizedClientLink>

        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Message ${seller.name} on WhatsApp`}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-utility bg-[var(--whatsapp-bg)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--whatsapp-bg-hover)] transition-colors"
          >
            <MessageCircle size={14} aria-hidden="true" />
            <span>WhatsApp</span>
          </a>
        )}

        {phone && (
          <a
            href={`tel:${phone}`}
            aria-label={`Call ${seller.name}`}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-utility border border-border bg-surface text-ink hover:bg-component-primary-hover transition-colors"
          >
            <Phone size={14} aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}
