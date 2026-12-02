import { HttpTypes } from "@medusajs/types"
import { CategoryNavbar } from "@/components/molecules/CategoryNavbar/CategoryNavbar"
import { ParentCategoryLinks } from "@/components/molecules/ParentCategoryLinks/ParentCategoryLinks"

export const Navbar = ({
  categories,
  parentCategories,
}: {
  categories: HttpTypes.StoreProductCategory[]
  parentCategories: HttpTypes.StoreProductCategory[]
}) => {
  return (
    <div
      className="hidden lg:block border-t border-border/70 bg-surface/80"
      data-testid="navbar"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-8 py-2">
        <ParentCategoryLinks
          parentCategories={parentCategories}
          categories={categories}
        />
        <CategoryNavbar
          categories={categories}
          parentCategories={parentCategories}
        />
      </div>
    </div>
  )
}
