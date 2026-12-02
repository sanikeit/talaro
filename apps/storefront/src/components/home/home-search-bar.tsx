"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, MapPin, ArrowRight } from "lucide-react";
import { useLocale } from "@/components/providers/Locale/LocaleProvider";
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink";

const QUICK_SEARCHES = ["Sneakers", "Running Shoes", "Trailhead", "Outdoor"];

export function HomeSearchBar() {
  const router = useRouter();
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (city.trim()) params.set("city", city.trim());

    const queryString = params.toString();
    router.push(queryString ? `/${locale}/search?${queryString}` : `/${locale}/search`);
  };

  return (
    <div className="w-full max-w-2xl space-y-3">
      <search>
        <form
          action={`/${locale}/search`}
          method="GET"
          onSubmit={handleSearch}
          className="rounded-card border border-border bg-surface p-2 shadow-card flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
        >
          <div className="flex-1 flex items-center gap-2.5 px-3 py-2 border-b sm:border-b-0 sm:border-r border-border">
            <Search size={18} aria-hidden="true" className="text-ink-secondary shrink-0" />
            <label htmlFor="home-search-query" className="sr-only">
              Search products, brands, or items
            </label>
            <input
              id="home-search-query"
              name="q"
              type="search"
              placeholder="Search shoes, electronics, gear..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              enterKeyHint="search"
              autoCorrect="off"
              spellCheck={false}
              className="w-full bg-transparent text-[1rem] sm:text-[0.875rem] text-ink placeholder:text-ink-secondary focus:outline-none"
            />
          </div>

          <div className="sm:w-44 flex items-center gap-2 px-3 py-2">
            <MapPin size={17} aria-hidden="true" className="text-accent-text shrink-0" />
            <label htmlFor="home-search-city" className="sr-only">
              City
            </label>
            <input
              id="home-search-city"
              name="city"
              type="text"
              placeholder="City (e.g. Sirsa)"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              enterKeyHint="search"
              autoComplete="address-level2"
              className="w-full bg-transparent text-[1rem] sm:text-[0.875rem] text-ink placeholder:text-ink-secondary focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="talaro-accent-action w-full sm:w-auto px-5 py-2.5 whitespace-nowrap"
          >
            <span>Find Stock</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </form>
      </search>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-ink-secondary font-medium">Try:</span>
        {QUICK_SEARCHES.map((term) => (
          <LocalizedClientLink
            key={term}
            href={`/search?q=${encodeURIComponent(term)}`}
            className="rounded-pill border border-border bg-surface/80 px-3 py-1 font-medium text-ink hover:border-border-strong hover:bg-component-primary transition-colors"
          >
            {term}
          </LocalizedClientLink>
        ))}
        <LocalizedClientLink
          href="/sellers"
          className="rounded-pill border border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] px-3 py-1 font-semibold text-accent-text hover:opacity-90 transition-opacity"
        >
          Browse all shops →
        </LocalizedClientLink>
      </div>
    </div>
  );
}
