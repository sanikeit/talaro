"use client";

import { useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { MapPin, Hash, SlidersHorizontal, X } from "lucide-react";

interface SellerFilterBarProps {
  initialCity?: string;
  initialPincode?: string;
}

export function SellerFilterBar({
  initialCity = "",
  initialPincode = "",
}: SellerFilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [city, setCity] = useState(initialCity || searchParams.get("city") || "");
  const [pincode, setPincode] = useState(
    initialPincode || searchParams.get("pincode") || ""
  );

  const handleApply = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const params = new URLSearchParams();
    if (city.trim()) params.set("city", city.trim());
    if (pincode.trim()) params.set("pincode", pincode.trim());

    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  const handleClear = () => {
    setCity("");
    setPincode("");
    router.push(pathname);
  };

  const hasFilters = Boolean(
    city || pincode || searchParams.get("city") || searchParams.get("pincode")
  );

  return (
    <search>
      <form
        onSubmit={handleApply}
        className="talaro-card p-4 mb-8 flex flex-col md:flex-row items-stretch md:items-end gap-3"
      >
        <div className="flex-1">
          <label
            htmlFor="city-input"
            className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1.5"
          >
            City
          </label>
          <div className="relative flex items-center">
            <MapPin
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 text-ink-secondary"
            />
            <input
              id="city-input"
              name="city"
              type="text"
              placeholder="e.g. Sirsa, Jaipur, Mumbai"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              autoComplete="address-level2"
              className="talaro-input pl-10"
            />
          </div>
        </div>

        <div className="flex-1">
          <label
            htmlFor="pincode-input"
            className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1.5"
          >
            Pincode
          </label>
          <div className="relative flex items-center">
            <Hash
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 text-ink-secondary"
            />
            <input
              id="pincode-input"
              name="pincode"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="e.g. 125055"
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
              autoComplete="postal-code"
              className="talaro-input pl-10"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1 md:pt-0">
          <button type="submit" className="talaro-accent-action flex-1 md:flex-none px-5">
            <SlidersHorizontal size={15} aria-hidden="true" />
            <span>Filter</span>
          </button>
          {hasFilters && (
            <button
              type="button"
              onClick={handleClear}
              className="talaro-secondary-action px-4"
            >
              <X size={15} aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </form>
    </search>
  );
}
