"use client"

import { useEffect, useState } from "react"
import { HttpTypes } from "@medusajs/types"
import { Menu, X, Store, Search, Grid3X3, PlusCircle } from "lucide-react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { TalaroLogo } from "@/components/common/TalaroLogo"
import { HeaderCategoryNavbar } from "@/components/molecules/HeaderCategoryNavbar/HeaderCategoryNavbar"
import { MobileCategoryNavbar } from "./components"

export const MobileNavbar = ({
  categories,
  parentCategories,
}: {
  categories: HttpTypes.StoreProductCategory[]
  parentCategories: HttpTypes.StoreProductCategory[]
}) => {
  const [isOpen, setIsOpen] = useState(false)

  const closeMenuHandler = () => setIsOpen(false)

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : ""
    return () => {
      document.body.style.overflow = ""
    }
  }, [isOpen])

  const primaryLinks = [
    { href: "/sellers", label: "Explore Local Shops", icon: Store },
    { href: "/search", label: "Search Live Stock", icon: Search },
    { href: "/categories", label: "Browse Catalog", icon: Grid3X3 },
    { href: "/become-a-seller", label: "List Your Shop", icon: PlusCircle },
  ]

  return (
    <div className="lg:hidden" data-testid="mobile-navbar">
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Open menu"
        aria-expanded={isOpen}
        data-testid="mobile-menu-toggle"
        className="inline-flex h-11 w-11 items-center justify-center rounded-utility text-ink hover:bg-component-primary transition-colors"
      >
        <Menu size={22} aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-50 flex flex-col bg-surface text-ink overflow-y-auto"
          data-testid="mobile-menu-drawer"
        >
          <div
            className="flex items-center justify-between border-b border-border px-4 py-3"
            data-testid="mobile-menu-header"
          >
            <TalaroLogo />
            <button
              type="button"
              onClick={closeMenuHandler}
              aria-label="Close menu"
              data-testid="mobile-menu-close-button"
              className="inline-flex h-11 w-11 items-center justify-center rounded-utility text-ink hover:bg-component-primary"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Mobile marketplace navigation" className="p-4 space-y-1.5">
            {primaryLinks.map(({ href, label, icon: Icon }) => (
              <LocalizedClientLink
                key={href}
                href={href}
                onClick={closeMenuHandler}
                className="flex items-center gap-3 rounded-card px-4 py-3.5 text-[0.9375rem] font-medium text-ink hover:bg-component-primary transition-colors"
              >
                <Icon size={18} aria-hidden="true" className="text-ink-secondary" />
                <span>{label}</span>
              </LocalizedClientLink>
            ))}
          </nav>

          {parentCategories.length > 0 && (
            <div className="border-t border-border pt-2">
              <HeaderCategoryNavbar
                onClose={closeMenuHandler}
                categories={categories}
                parentCategories={parentCategories}
              />
              <div className="p-4">
                <MobileCategoryNavbar
                  onClose={closeMenuHandler}
                  categories={categories}
                  parentCategories={parentCategories}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
