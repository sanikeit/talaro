import { Store } from "lucide-react";
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink";
import { SellerCard, SellerData } from "@/components/sellers/seller-card";
import { SellerFilterBar } from "@/components/sellers/seller-filter-bar";

interface SellersPageContentProps {
  searchParams: Promise<{ city?: string; pincode?: string }>;
}

export async function SellersPageContent({ searchParams }: SellersPageContentProps) {
  const resolvedParams = await searchParams;
  const city = resolvedParams?.city?.trim();
  const pincode = resolvedParams?.pincode?.trim();

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:9000";
  const queryParams = new URLSearchParams({ limit: "50" });
  if (city) queryParams.set("city", city);
  if (pincode) queryParams.set("pincode", pincode);

  let sellers: SellerData[] = [];
  let fetchError: string | null = null;

  try {
    const res = await fetch(`${apiUrl}/public/sellers?${queryParams.toString()}`, {
      next: { revalidate: 30 },
    });
    if (res.ok) {
      const data = await res.json();
      sellers = data.sellers || [];
    } else {
      fetchError = `Failed to load sellers (HTTP ${res.status})`;
    }
  } catch (err: any) {
    fetchError = err.message || "Network error loading sellers";
  }

  return (
    <main className="talaro-page flex-1 pb-16">
      <div className="border-b border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-text mb-2">
                Merchant Directory
              </p>
              <h1 className="heading-xl text-ink mb-2">
                Verified local storefronts
              </h1>
              <p className="text-md text-ink-secondary max-w-2xl">
                Browse active neighbourhood shops and wholesalers. Check their stock or connect straight on WhatsApp.
              </p>
            </div>
            {!fetchError && (
              <span className="inline-flex items-center gap-2 rounded-pill border border-border bg-component-primary px-3.5 py-1.5 text-xs font-semibold text-ink tabular-nums w-fit">
                <Store size={14} aria-hidden="true" className="text-accent-text" />
                <span>
                  {sellers.length} {sellers.length === 1 ? "shop" : "shops"} listed
                </span>
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8">
        <SellerFilterBar initialCity={city} initialPincode={pincode} />

        {fetchError && (
          <div
            role="alert"
            className="p-4 mb-6 rounded-card bg-negative-secondary border border-negative-secondary text-negative-on-secondary text-sm font-medium"
          >
            {fetchError}
          </div>
        )}

        {!fetchError && sellers.length === 0 ? (
          <div className="talaro-card text-center py-16 px-6 my-6">
            <div className="talaro-icon-box mx-auto mb-4">
              <Store size={22} aria-hidden="true" />
            </div>
            <h2 className="heading-md text-ink mb-2">
              {city
                ? `No storefronts in ${city} yet`
                : pincode
                ? `No storefronts in pincode ${pincode} yet`
                : "No storefronts found yet"}
            </h2>
            <p className="text-md text-ink-secondary max-w-md mx-auto mb-6">
              Try clearing your area filter or explore all listed shops on Talaro.
            </p>
            {(city || pincode) && (
              <LocalizedClientLink href="/sellers" className="talaro-primary-action">
                Show all storefronts
              </LocalizedClientLink>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sellers.map((seller) => (
              <SellerCard key={seller.id} seller={seller} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
