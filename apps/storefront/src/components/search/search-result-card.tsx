import { Image as ImageIcon, MapPin, MessageCircle, Store } from "lucide-react";
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink";
import { buildProductEnquiryLink } from "@/lib/whatsapp";
import { HoldButton } from "@/components/hold/hold-button";
import { ResilientImage } from "@/components/common/ResilientImage";
import {
  AvailabilityBadge,
  AvailabilityReportButton,
} from "@/components/common/availability-badge";

export interface SearchProduct {
  id: string;
  title: string;
  thumbnail: string | null;
  description: string | null;
  is_held?: boolean;
  seller: {
    id: string;
    handle: string;
    name: string;
    city: string | null;
    phone: string | null;
    whatsapp_phone: string | null;
  };
  offers: Array<{
    id: string;
    price: number;
    currency: string;
    stock_status: string;
    availability_state?: "green" | "yellow" | "red";
    last_confirmed_at?: string | null;
    is_held?: boolean;
  }>;
}

interface SearchResultCardProps {
  product: SearchProduct;
}

export function SearchResultCard({ product }: SearchResultCardProps) {
  const seller = product.seller;
  const phone = seller.whatsapp_phone || seller.phone;
  const enquiryUrl = phone
    ? buildProductEnquiryLink(phone, product.title, seller.name)
    : null;

  const prices = (product.offers || [])
    .map((o) => o.price)
    .filter((p) => typeof p === "number" && !isNaN(p));

  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const primaryOffer = product.offers?.[0];
  const canHold = Boolean(primaryOffer?.id);
  let priceDisplay: string;
  if (prices.length > 0) {
    const maxPrice = Math.max(...prices);
    if (minPrice === maxPrice) {
      priceDisplay = `₹${minPrice.toLocaleString("en-IN")}`;
    } else {
      priceDisplay = `₹${minPrice.toLocaleString("en-IN")} – ₹${maxPrice.toLocaleString("en-IN")}`;
    }
  } else {
    priceDisplay = "Price on request";
  }

  return (
    <article className="talaro-card talaro-card-interactive group overflow-hidden flex flex-col justify-between">
      <div>
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-component-primary flex items-center justify-center">
          <ResilientImage
            src={product.thumbnail}
            alt={product.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            fallback={
              <div className="flex flex-col items-center justify-center text-ink-secondary p-4 text-center">
                <ImageIcon size={30} aria-hidden="true" className="mb-1.5 opacity-60" />
                <span className="text-xs">No image preview</span>
              </div>
            }
          />
          <div className="absolute top-3 left-3 z-10 flex flex-col items-start gap-1.5">
            {product.is_held && (
              <span className="rounded-pill bg-stale-bg px-2.5 py-1 text-[11px] font-semibold text-stale border border-warning/30">
                On Hold (24h)
              </span>
            )}
            <AvailabilityBadge
              state={primaryOffer?.availability_state}
              lastConfirmedAt={primaryOffer?.last_confirmed_at}
            />
          </div>
        </div>

        <div className="p-4 pb-3">
          <h3
            className="heading-sm text-ink line-clamp-2 min-h-[2.75rem]"
            title={product.title}
          >
            {product.title}
          </h3>

          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-lg font-bold text-price tabular-nums tracking-tight">
              {priceDisplay}
            </span>
          </div>

          <div className="mt-3 pt-3 border-t border-border flex items-center justify-between text-xs gap-2">
            <LocalizedClientLink
              href={`/s/${seller.handle}`}
              className="inline-flex items-center gap-1.5 font-semibold text-ink hover:text-accent-text truncate max-w-[62%] transition-colors"
              title={seller.name}
            >
              <Store size={13} aria-hidden="true" className="shrink-0 text-ink-secondary" />
              <span className="truncate">{seller.name}</span>
            </LocalizedClientLink>

            <div className="inline-flex items-center gap-1 text-ink-secondary truncate shrink-0">
              <MapPin size={12} aria-hidden="true" className="text-accent-text shrink-0" />
              <span className="truncate">{seller.city || "Local shop"}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-border p-4 pt-3 grid grid-cols-2 gap-2 bg-component-primary/40">
        {enquiryUrl ? (
          <a
            href={enquiryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-utility bg-[var(--whatsapp-bg)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--whatsapp-bg-hover)] transition-colors"
          >
            <MessageCircle size={14} aria-hidden="true" />
            <span>WhatsApp</span>
          </a>
        ) : (
          <LocalizedClientLink
            href={`/s/${seller.handle}`}
            className="inline-flex min-h-[40px] items-center justify-center rounded-utility border border-border bg-surface px-3 py-2 text-xs font-semibold text-ink hover:bg-component-primary-hover transition-colors"
          >
            View Shop
          </LocalizedClientLink>
        )}

        <div className="flex flex-col items-end gap-1">
          <HoldButton
            offerId={primaryOffer?.id || ""}
            productTitle={product.title}
            productThumbnail={product.thumbnail}
            price={minPrice}
            sellerName={seller.name}
            sellerCity={seller.city}
            isHeld={!canHold || product.is_held}
          />
          {primaryOffer?.id && (
            <AvailabilityReportButton offerId={primaryOffer.id} />
          )}
        </div>
      </div>
    </article>
  );
}
