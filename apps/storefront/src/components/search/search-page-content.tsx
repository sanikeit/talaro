import { Search, Store, X } from "lucide-react";
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink";
import { SearchBar } from "./search-bar";
import { SearchResultCard, SearchProduct } from "./search-result-card";

interface SearchPageContentProps {
  searchParams: Promise<{
    q?: string;
    city?: string;
    pincode?: string;
    limit?: string;
    offset?: string;
  }>;
}

const SUGGESTED_QUERIES = ["Sneakers", "Running Shoes", "Boots", "Outdoor"];

export async function SearchPageContent({
  searchParams,
}: SearchPageContentProps) {
  const resolvedParams = await searchParams;
  const q = resolvedParams?.q?.trim() || "";
  const city = resolvedParams?.city?.trim() || "";
  const pincode = resolvedParams?.pincode?.trim() || "";
  const limit = resolvedParams?.limit ? parseInt(resolvedParams.limit, 10) : 20;
  const offset = resolvedParams?.offset ? parseInt(resolvedParams.offset, 10) : 0;

  if (!q) {
    return (
      <main className="talaro-page flex-1 pb-16">
        <div className="border-b border-border bg-surface">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-text mb-2">
              Inventory Search
            </p>
            <h1 className="heading-xl text-ink mb-2">
              Search live stock across local shops
            </h1>
            <p className="text-md text-ink-secondary max-w-2xl">
              Look up specific products, check transparent INR prices, and reserve for 24 hours with zero prepayment.
            </p>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8">
          <SearchBar initialQuery="" initialCity={city} initialPincode={pincode} />

          <div className="talaro-card p-10 text-center my-6">
            <div className="talaro-icon-box mx-auto mb-4">
              <Search size={22} aria-hidden="true" />
            </div>
            <h2 className="heading-md text-ink mb-2">
              Start typing a product or brand name
            </h2>
            <p className="text-md text-ink-secondary mb-6 max-w-md mx-auto">
              Search by item name or SKU, narrow down by your city, or jump straight to active storefronts.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
              {SUGGESTED_QUERIES.map((term) => (
                <LocalizedClientLink
                  key={term}
                  href={`/search?q=${encodeURIComponent(term)}`}
                  className="rounded-pill border border-border bg-component-primary px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-component-primary-hover transition-colors"
                >
                  {term}
                </LocalizedClientLink>
              ))}
            </div>

            <LocalizedClientLink href="/sellers" className="talaro-primary-action">
              <Store size={16} aria-hidden="true" />
              <span>Browse all storefronts</span>
            </LocalizedClientLink>
          </div>
        </div>
      </main>
    );
  }

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:9000";
  const url = new URL(`${apiUrl}/public/products`);
  url.searchParams.set("q", q);
  if (city) url.searchParams.set("city", city);
  if (pincode) url.searchParams.set("pincode", pincode);
  url.searchParams.set("limit", limit.toString());
  url.searchParams.set("offset", offset.toString());

  let products: SearchProduct[] = [];
  let totalCount = 0;
  let fetchError: string | null = null;

  try {
    const res = await fetch(url.toString(), {
      next: { revalidate: 30 },
    });
    if (res.ok) {
      const data = await res.json();
      products = data.products || [];
      totalCount = typeof data.count === "number" ? data.count : products.length;
    } else {
      fetchError = `Failed to load search results (HTTP ${res.status})`;
    }
  } catch (err: any) {
    fetchError = err.message || "Network error loading search results";
  }

  const removeCityUrl = `/search?q=${encodeURIComponent(q)}${
    pincode ? `&pincode=${encodeURIComponent(pincode)}` : ""
  }`;
  const removePincodeUrl = `/search?q=${encodeURIComponent(q)}${
    city ? `&city=${encodeURIComponent(city)}` : ""
  }`;
  const clearAllUrl = `/search?q=${encodeURIComponent(q)}`;

  return (
    <main className="talaro-page flex-1 pb-16">
      <div className="border-b border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-text mb-1.5">
            Search Results
          </p>
          <h1 className="heading-lg text-ink">
            Results for &ldquo;{q}&rdquo;{city ? ` in ${city}` : ""}
          </h1>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8">
        <SearchBar initialQuery={q} initialCity={city} initialPincode={pincode} />

        {(city || pincode) && (
          <div className="flex flex-wrap items-center gap-2 mb-6">
            <span className="text-xs font-medium text-ink-secondary mr-1">Active filters:</span>
            {city && (
              <LocalizedClientLink
                href={removeCityUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill border border-border bg-surface text-ink text-xs font-medium hover:bg-component-primary transition-colors"
                title="Remove city filter"
              >
                <span>City: {city}</span>
                <X size={13} aria-hidden="true" />
              </LocalizedClientLink>
            )}
            {pincode && (
              <LocalizedClientLink
                href={removePincodeUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill border border-border bg-surface text-ink text-xs font-medium hover:bg-component-primary transition-colors"
                title="Remove pincode filter"
              >
                <span>Pincode: {pincode}</span>
                <X size={13} aria-hidden="true" />
              </LocalizedClientLink>
            )}
            <LocalizedClientLink
              href={clearAllUrl}
              className="text-xs font-medium text-ink-secondary hover:text-ink underline ml-2 transition-colors"
            >
              Clear all filters
            </LocalizedClientLink>
          </div>
        )}

        {fetchError && (
          <div
            role="alert"
            className="p-4 mb-6 rounded-card bg-negative-secondary border border-negative-secondary text-negative-on-secondary text-sm font-medium"
          >
            {fetchError}
          </div>
        )}

        {!fetchError && products.length === 0 ? (
          <div className="talaro-card text-center py-16 px-6 my-6">
            <div className="talaro-icon-box mx-auto mb-4">
              <Search size={22} aria-hidden="true" />
            </div>
            <h2 className="heading-md text-ink mb-2">
              No stock matched &ldquo;{q}&rdquo;{city ? ` in ${city}` : ""}
            </h2>
            <p className="text-md text-ink-secondary max-w-md mx-auto mb-6">
              Try a broader keyword, remove city restrictions, or browse storefronts directly to message merchants on WhatsApp.
            </p>
            <LocalizedClientLink href="/sellers" className="talaro-primary-action">
              Browse all storefronts
            </LocalizedClientLink>
          </div>
        ) : (
          <>
            <div className="mb-6" aria-live="polite">
              <p className="text-sm font-medium text-ink-secondary tabular-nums">
                {totalCount} {totalCount === 1 ? "listing" : "listings"} from verified local shops
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((product) => (
                <SearchResultCard
                  key={`${product.id}-${product.seller.id}`}
                  product={product}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
