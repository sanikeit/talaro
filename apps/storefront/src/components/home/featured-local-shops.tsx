import { ArrowRight, Store } from "lucide-react";
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink";
import { SellerCard, SellerData } from "@/components/sellers/seller-card";
import { SearchResultCard, SearchProduct } from "@/components/search/search-result-card";

function isSearchProduct(value: unknown): value is SearchProduct {
  if (!value || typeof value !== "object") return false;

  const product = value as Partial<SearchProduct>;
  return (
    typeof product.id === "string" &&
    typeof product.title === "string" &&
    Boolean(product.seller && typeof product.seller.id === "string") &&
    Array.isArray(product.offers)
  );
}

async function fetchFeaturedData(): Promise<{
  sellers: SellerData[];
  products: SearchProduct[];
}> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:9000";

  try {
    const [sellersRes, productsRes] = await Promise.all([
      fetch(`${apiUrl}/public/sellers?limit=6`, {
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(4000),
      }).catch(() => null),
      fetch(`${apiUrl}/public/products?limit=6`, {
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(4000),
      }).catch(() => null),
    ]);

    const sellersJson = sellersRes?.ok ? await sellersRes.json().catch(() => null) : null;
    const productsJson = productsRes?.ok ? await productsRes.json().catch(() => null) : null;

    return {
      sellers: Array.isArray(sellersJson?.sellers) ? sellersJson.sellers : [],
      products: Array.isArray(productsJson?.products)
        ? productsJson.products.filter(isSearchProduct)
        : [],
    };
  } catch {
    return { sellers: [], products: [] };
  }
}

export async function FeaturedLocalShops() {
  const { sellers, products } = await fetchFeaturedData();

  return (
    <div className="space-y-16">
      {/* Verified & Active Shops Grid */}
      <section aria-labelledby="featured-shops-heading" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-text mb-1.5">
              Live Merchant Directory
            </p>
            <h2 id="featured-shops-heading" className="heading-lg text-ink">
              Featured local storefronts
            </h2>
          </div>
          <LocalizedClientLink
            href="/sellers"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:text-accent-text transition-colors w-fit"
          >
            <span>Explore all storefronts</span>
            <ArrowRight size={15} aria-hidden="true" />
          </LocalizedClientLink>
        </div>

        {sellers.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sellers.map((seller) => (
              <SellerCard key={seller.id} seller={seller} />
            ))}
          </div>
        ) : (
          <div className="talaro-card p-8 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="talaro-icon-box shrink-0">
                <Store size={20} aria-hidden="true" />
              </div>
              <div>
                <h3 className="heading-sm text-ink mb-1">Local storefronts are syncing</h3>
                <p className="text-md text-ink-secondary max-w-lg">
                  Browse the directory or search directly by city and pincode to connect with nearby suppliers.
                </p>
              </div>
            </div>
            <LocalizedClientLink href="/sellers" className="talaro-primary-action shrink-0">
              View Directory
            </LocalizedClientLink>
          </div>
        )}
      </section>

      {/* Live Inventory Shelf (only shown when INR offers exist) */}
      {products.length > 0 && (
        <section aria-labelledby="featured-stock-heading" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-text mb-1.5">
                Ready for 24h Hold
              </p>
              <h2 id="featured-stock-heading" className="heading-lg text-ink">
                Fresh in local inventory
              </h2>
            </div>
            <LocalizedClientLink
              href="/search"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:text-accent-text transition-colors w-fit"
            >
              <span>Search all items</span>
              <ArrowRight size={15} aria-hidden="true" />
            </LocalizedClientLink>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product) => (
              <SearchResultCard
                key={`${product.id}-${product.seller.id}`}
                product={product}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function FeaturedShopsSkeleton() {
  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="flex items-end justify-between mb-8">
        <div className="space-y-2">
          <div className="h-3 w-32 rounded-pill bg-component-primary animate-pulse" />
          <div className="h-8 w-64 rounded-utility bg-component-primary animate-pulse" />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="talaro-card overflow-hidden animate-pulse"
          >
            <div className="h-28 bg-component-primary" />
            <div className="p-5 space-y-3">
              <div className="h-5 w-40 rounded-utility bg-component-primary" />
              <div className="h-4 w-full rounded-utility bg-component-primary" />
              <div className="h-10 w-full rounded-utility bg-component-primary mt-4" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
