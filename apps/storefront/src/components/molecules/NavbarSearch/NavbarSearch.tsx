"use client"

import { Suspense, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Search } from "lucide-react"
import clsx from "clsx"
import { useLocale } from "@/components/providers/Locale/LocaleProvider"

interface Props {
  className?: string
}

export const NavbarSearch = ({ className }: Props) => (
  <Suspense fallback={<NavbarSearchForm className={className} initialQuery="" />}>
    <NavbarSearchWithQuery className={className} />
  </Suspense>
)

const NavbarSearchWithQuery = ({ className }: Props) => {
  const searchParams = useSearchParams()
  const initial = searchParams.get("q") || searchParams.get("query") || ""
  return <NavbarSearchForm className={className} initialQuery={initial} />
}

const NavbarSearchForm = ({
  className,
  initialQuery,
}: Props & { initialQuery: string }) => {
  const router = useRouter()
  const locale = useLocale()
  const [search, setSearch] = useState(initialQuery)

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const trimmed = search.trim()
    const target = trimmed
      ? `/${locale}/search?q=${encodeURIComponent(trimmed)}`
      : `/${locale}/search`
    router.push(target)
  }

  return (
    <search className={clsx("w-full", className)}>
      <form
        action={`/${locale}/search`}
        method="GET"
        onSubmit={handleSubmit}
        className="relative flex items-center"
      >
        <label htmlFor="header-stock-search" className="sr-only">
          Search local stock
        </label>
        <Search
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 text-ink-secondary"
        />
        <input
          id="header-stock-search"
          type="search"
          name="q"
          placeholder="Search products, brands, shops..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          enterKeyHint="search"
          autoCorrect="off"
          spellCheck={false}
          className="h-10 w-full rounded-pill border border-border bg-component-primary pl-9 pr-4 text-[1rem] sm:text-[0.8125rem] text-ink placeholder:text-ink-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring transition-colors"
        />
      </form>
    </search>
  )
}
