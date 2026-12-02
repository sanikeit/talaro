import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, MapPin, MessageCircle, PackageOpen, Phone, ShieldCheck } from "lucide-react";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { ProductCard, ProductItem } from "@/components/sellers/product-card";
import { SellerShareButton } from "@/components/sellers/seller-share-button";
import { SellerMobileActions } from "./seller-mobile-actions";
import { ResilientImage, SellerMonogram } from "@/components/common/ResilientImage";

export interface SellerDetail {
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

interface SellerDetailContentProps {
  handle: string;
  initialData?: any;
  backHref?: string;
}

export async function SellerDetailContent({
  handle,
  initialData,
  backHref = "/sellers",
}: SellerDetailContentProps) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:9000";

  let status = 200;
  let data: any = initialData || null;

  if (!data) {
    try {
      const res = await fetch(`${apiUrl}/public/sellers/${handle}`, {
        next: { revalidate: 30 },
      });
      status = res.status;
      if (res.ok) {
        data = await res.json();
      }
    } catch (error: any) {
      console.error(`Error loading seller ${handle}:`, error);
      status = 500;
    }
  }

  if (status === 404 || !data?.seller) {
    notFound();
  }

  const seller: SellerDetail = data.seller;
  const products: ProductItem[] = data.products || [];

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

  const memberSince = seller.created_at
    ? new Date(seller.created_at).toLocaleDateString("en-IN", {
        month: "short",
        year: "numeric",
      })
    : "Recently";

  const locationText = seller.city
    ? `${seller.city}${seller.pincode ? `, ${seller.pincode}` : ""}`
    : "Location shared on enquiry";

  return (
    <main className="talaro-page flex-1 pb-28 md:pb-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6">
        <div className="mb-5">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink transition-colors group"
          >
            <ArrowLeft
              size={15}
              aria-hidden="true"
              className="transition-transform group-hover:-translate-x-0.5"
            />
            <span>Back to all storefronts</span>
          </Link>
        </div>

        {/* Storefront Banner & Identity Card */}
        <section className="talaro-card overflow-hidden mb-10">
          <div className="relative h-44 sm:h-56 md:h-64 w-full overflow-hidden bg-gradient-to-br from-[#e7dfd3] via-[#efeae0] to-[#dfd3c1] dark:from-[#26221c] dark:via-[#1e1b17] dark:to-[#2e261f]">
            <ResilientImage
              src={seller.banner}
              alt={`${seller.name} storefront banner`}
              priority
              className="h-full w-full object-cover"
              fallback={
                <div
                  aria-hidden="true"
                  className="h-full w-full flex items-center justify-center bg-[radial-gradient(circle_at_30%_25%,rgba(194,65,12,0.16),transparent_60%)]"
                >
                  <span className="font-editorial italic text-5xl sm:text-7xl text-ink/10 select-none">
                    {seller.name}
                  </span>
                </div>
              }
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent"
            />
          </div>

          <div className="px-6 pb-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 -mt-10 sm:-mt-12 mb-4 relative z-10">
              <div className="flex items-end gap-4">
                <div className="h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-card border-4 border-surface bg-surface shadow-card shrink-0">
                  <ResilientImage
                    src={seller.logo}
                    alt={`${seller.name} logo`}
                    width={96}
                    height={96}
                    priority
                    className="h-full w-full object-cover"
                    fallback={<SellerMonogram name={seller.name} textClassName="text-2xl sm:text-3xl" />}
                  />
                </div>

                <div className="pt-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h1 className="heading-lg text-ink">{seller.name}</h1>
                    <span
                      className={`inline-flex items-center gap-1 rounded-pill px-2.5 py-0.5 text-xs font-semibold ${
                        isVerified
                          ? "bg-verified-bg text-verified"
                          : "border border-border bg-component-primary text-ink-secondary"
                      }`}
                    >
                      {isVerified && <ShieldCheck size={12} aria-hidden="true" />}
                      <span>{badgeLabel}</span>
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-center gap-4 text-xs sm:text-sm text-ink-secondary flex-wrap">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin size={14} aria-hidden="true" className="text-accent-text shrink-0" />
                      <span>{locationText}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar size={14} aria-hidden="true" className="shrink-0" />
                      <span>Joined {memberSince}</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="hidden md:flex items-center gap-2.5 shrink-0">
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="talaro-whatsapp-action px-5"
                  >
                    <MessageCircle size={16} aria-hidden="true" />
                    <span>Chat on WhatsApp</span>
                  </a>
                )}

                {seller.phone && (
                  <a
                    href={`tel:${seller.phone}`}
                    className="talaro-secondary-action px-4"
                  >
                    <Phone size={15} aria-hidden="true" />
                    <span>Call</span>
                  </a>
                )}

                <SellerShareButton sellerName={seller.name} handle={seller.handle} />
              </div>
            </div>

            {seller.description && (
              <p className="text-md text-ink-secondary max-w-3xl leading-relaxed">
                {seller.description}
              </p>
            )}
          </div>
        </section>

        {/* Products Catalog */}
        <section className="mb-12">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-text mb-1">
                In-Store Catalog
              </p>
              <h2 className="heading-md text-ink tabular-nums">
                Items from {seller.name} ({products.length})
              </h2>
            </div>
          </div>

          {products.length === 0 ? (
            <div className="talaro-card p-10 text-center">
              <div className="talaro-icon-box mx-auto mb-4">
                <PackageOpen size={22} aria-hidden="true" />
              </div>
              <h3 className="heading-sm text-ink mb-2">No products published yet</h3>
              <p className="text-md text-ink-secondary max-w-md mx-auto mb-6">
                {whatsappUrl
                  ? "This storefront hasn't synced items yet. Message the merchant directly on WhatsApp to check current shelf stock."
                  : "This storefront is setting up its live inventory. Check back shortly or explore other local sellers."}
              </p>
              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="talaro-whatsapp-action px-5"
                >
                  <MessageCircle size={16} aria-hidden="true" />
                  <span>Ask what&apos;s in stock on WhatsApp</span>
                </a>
              ) : (
                <Link href={backHref} className="talaro-primary-action">
                  Browse other storefronts
                </Link>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  seller={{
                    name: seller.name,
                    phone: seller.phone,
                    whatsapp_phone: seller.whatsapp_phone,
                  }}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      <SellerMobileActions seller={seller} products={products} />
    </main>
  );
}
