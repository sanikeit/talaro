"use client";

import { useState } from "react";
import { MapPin, Search } from "lucide-react";
import { useLocale } from "@/components/providers/Locale/LocaleProvider";

interface SearchBarProps {
  initialQuery?: string;
  initialCity?: string;
  initialPincode?: string;
}

export function SearchBar({
  initialQuery = "",
  initialCity = "",
  initialPincode = "",
}: SearchBarProps) {
  const locale = useLocale();
  const [query, setQuery] = useState(initialQuery);
  const [city, setCity] = useState(initialCity);

  return (
    <search>
      <form
        action={`/${locale}/search`}
        method="get"
        className="talaro-card p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mb-6"
      >
        {initialPincode ? (
          <input type="hidden" name="pincode" value={initialPincode} />
        ) : null}

        <div className="flex-1 flex items-center gap-2.5 px-3 py-2 border-b sm:border-b-0 sm:border-r border-border">
          <Search size={18} aria-hidden="true" className="text-ink-secondary shrink-0" />
          <label htmlFor="search-page-q" className="sr-only">
            Search products, brands, or items
          </label>
          <input
            id="search-page-q"
            type="search"
            name="q"
            placeholder="Search products, brands, or items"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            enterKeyHint="search"
            autoCorrect="off"
            spellCheck={false}
            className="w-full bg-transparent text-[1rem] sm:text-sm text-ink placeholder:text-ink-secondary focus:outline-none"
          />
        </div>

        <div className="sm:w-48 flex items-center gap-2 px-3 py-2">
          <MapPin size={17} aria-hidden="true" className="text-accent-text shrink-0" />
          <label htmlFor="search-page-city" className="sr-only">
            City
          </label>
          <input
            id="search-page-city"
            type="text"
            name="city"
            placeholder="City"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            autoComplete="address-level2"
            enterKeyHint="search"
            className="w-full bg-transparent text-[1rem] sm:text-sm text-ink placeholder:text-ink-secondary focus:outline-none"
          />
        </div>

        <button type="submit" className="talaro-accent-action w-full sm:w-auto px-6">
          Search
        </button>
      </form>
    </search>
  );
}
