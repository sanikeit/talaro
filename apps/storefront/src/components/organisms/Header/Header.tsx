import { Suspense } from "react"
import { HttpTypes } from "@medusajs/types"

import { MobileNavbar } from "@/components/cells/MobileNavbar/MobileNavbar"
import { Navbar } from "@/components/cells/Navbar/Navbar"
import { NavbarSearch } from "@/components/molecules/NavbarSearch/NavbarSearch"
import CountrySelector from "@/components/molecules/CountrySelector/CountrySelector"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { TalaroLogo } from "@/components/common/TalaroLogo"
import { ThemeToggle } from "@/components/theme/theme-toggle"
import { listCategories } from "@/lib/data/categories"
import { listRegions } from "@/lib/data/regions"
import { HeaderAccount, HeaderAccountFallback } from "./HeaderAccount"

export const Header = async () => {
  const [regions, { categories, parentCategories }] = await Promise.all([
    listRegions(),
    listCategories({ query: { include_ancestors_tree: true } }) as Promise<{
      categories: HttpTypes.StoreProductCategory[]
      parentCategories: HttpTypes.StoreProductCategory[]
    }>,
  ])

  const navLinks = [
    { href: "/sellers", label: "Explore Shops" },
    { href: "/search", label: "Find Stock" },
    { href: "/categories", label: "Catalog" },
    { href: "/become-a-seller", label: "List Your Shop" },
  ]

  return (
    <header
      data-testid="header"
      className="sticky top-0 z-40 border-b border-border bg-[var(--glass)] backdrop-blur-md"
    >
      <div
        className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8"
        data-testid="header-top"
      >
        <div className="flex items-center gap-3 min-w-0">
          <MobileNavbar
            parentCategories={parentCategories}
            categories={categories}
          />
          <LocalizedClientLink
            href="/"
            className="inline-flex items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current rounded-utility"
            data-testid="header-logo-link"
            aria-label="Talaro home"
          >
            <TalaroLogo />
          </LocalizedClientLink>

          <nav
            aria-label="Primary marketplace navigation"
            className="hidden lg:flex items-center gap-1 ml-4"
          >
            {navLinks.map((item) => (
              <LocalizedClientLink
                key={item.href}
                href={item.href}
                className="rounded-utility px-3 py-2 text-[0.875rem] font-medium text-ink-secondary hover:bg-component-primary hover:text-ink transition-colors whitespace-nowrap"
              >
                {item.label}
              </LocalizedClientLink>
            ))}
          </nav>
        </div>

        <div className="hidden md:block flex-1 max-w-sm" data-testid="navbar-search-desktop">
          <NavbarSearch />
        </div>

        <div
          className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0"
          data-testid="header-actions"
        >
          <ThemeToggle />
          <CountrySelector regions={regions} />
          <Suspense fallback={<HeaderAccountFallback />}>
            <HeaderAccount />
          </Suspense>
        </div>
      </div>

      <div className="border-t border-border/70 px-4 py-2 md:hidden" data-testid="navbar-search-mobile">
        <NavbarSearch />
      </div>

      {parentCategories.length > 0 && (
        <Navbar categories={categories} parentCategories={parentCategories} />
      )}
    </header>
  )
}
