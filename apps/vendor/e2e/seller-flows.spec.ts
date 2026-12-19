import { expect, test, type Page, type Route } from "@playwright/test"

type Listing = {
  offer_id: string
  product_id: string
  title: string
  description?: string
  category?: { id: string; label: string }
  status: string
  price_mode: "fixed" | "negotiable" | "starting_from" | "on_request"
  price_amount?: number
}

const templates = {
  categories: [
    { id: "general", label: "General", attributes: [] },
    { id: "tools", label: "Tools", attributes: ["brand", "condition"] },
  ],
  attributes: { brand: "Brand", condition: "Condition" },
}

const authToken = "eyJhbGciOiJub25lIn0.eyJpZCI6InNlbGxlcl8xIn0."

async function json(route: Route, body: unknown, status = 200) {
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) })
}

async function openSellerRoute(page: Page, path: string) {
  await page.addInitScript(({ token }) => {
    localStorage.setItem("mercur_vendor_auth_token", token)
    localStorage.setItem("mercur_vendor_seller_id", "seller_1")
  }, { token: authToken })
  await page.goto(`/seller${path}`)
}

async function mockSellerApi(
  page: Page,
  options: {
    listings?: Listing[]
    importFailure?: string
    availability?: Array<Record<string, unknown>>
    holds?: Array<Record<string, unknown>>
    onRequest?: (path: string, body: unknown) => void
  } = {},
) {
  const listings = options.listings ?? []
  const availability = options.availability ?? []
  const holds = options.holds ?? []

  // Match the backend origin exactly. A broad **/vendor/** pattern also catches
  // Vite's /@fs/.../@mercurjs/vendor stylesheet path and leaves the UI blank.
  await page.route("http://localhost:9000/vendor/**", async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    const body = request.postDataJSON?.() ?? null
    options.onRequest?.(path, body)

    if (path === "/vendor/members/me") {
      return json(route, {
        seller_member: {
          id: "seller_member_1",
          email: "seller@example.test",
          permissions: null,
          seller: { id: "seller_1", name: "Talaro test shop" },
        },
      })
    }
    if (path === "/vendor/listings/templates") return json(route, templates)
    if (path === "/vendor/listings" && request.method() === "GET") return json(route, { listings })
    if (path === "/vendor/listings" && request.method() === "POST") {
      return json(route, { listing: { offer_id: "offer-created" } }, 201)
    }
    if (path === "/vendor/listings/import-url" && request.method() === "POST") {
      if (options.importFailure) return json(route, { message: options.importFailure }, 400)
      return json(route, {
        extractor: "generic",
        draft: {
          id: "draft_1",
          title: "Bosch GSB 600 drill",
          category_id: "tools",
          description: "A compact corded drill.",
          image_url: "https://images.example.test/drill.jpg",
          attributes: { brand: "Bosch", condition: "New" },
          price_mode: "fixed",
          price_amount: 2499,
          source_url: "https://source.example.test/drill",
        },
      })
    }
    if (path === "/vendor/listings/import-drafts/draft_1" && request.method() === "POST") {
      return json(route, { listing: { offer_id: "offer-imported" } }, 201)
    }
    if (path === "/vendor/listings/import-drafts/draft_1" && request.method() === "DELETE") {
      return json(route, { deleted: true })
    }
    if (path === "/vendor/availability" && request.method() === "GET") {
      return json(route, { availability })
    }
    if (path === "/vendor/availability" && request.method() === "POST") {
      const offerId = (body as { offer_id?: string } | null)?.offer_id
      const item = availability.find((entry) => entry.offer_id === offerId)
      if (item) {
        item.state = "green"
        item.last_confirmed_at = "2026-12-19T10:00:00.000Z"
      }
      return json(route, { availability: item })
    }
    if (path === "/vendor/holds" && request.method() === "GET") return json(route, { holds })
    const holdMatch = path.match(/^\/vendor\/holds\/([^/]+)\/(confirm|reject|pickup)$/)
    if (holdMatch && request.method() === "POST") {
      const hold = holds.find((entry) => entry.id === holdMatch[1])
      if (hold) hold.status = holdMatch[2] === "pickup" ? "picked_up" : holdMatch[2] === "confirm" ? "confirmed" : "rejected"
      return json(route, { hold })
    }
    return json(route, { message: `Unhandled vendor request: ${path}` }, 404)
  })
}

test("seller creates a complete manual listing", async ({ page }) => {
  const requests: Array<{ path: string; body: unknown }> = []
  await mockSellerApi(page, { onRequest: (path, body) => requests.push({ path, body }) })
  await openSellerRoute(page, "/listings")

  await expect(page.getByRole("heading", { name: "New listing" })).toBeVisible()
  await page.getByLabel("Product name *").fill("Makita cordless drill")
  await page.getByLabel("Category *").selectOption("tools")
  await page.getByLabel("Brand").fill("Makita")
  await page.getByLabel("Condition").fill("New")
  await page.getByLabel("Price type").selectOption("fixed")
  await page.getByLabel("Price (INR)").fill("3999")
  await page.getByRole("button", { name: "Create listing" }).click()

  await expect(page.getByText("Listing created. Add another one below.")).toBeVisible()
  expect(requests.find((entry) => entry.path === "/vendor/listings" && (entry.body as { title?: string })?.title === "Makita cordless drill")?.body).toMatchObject({
    title: "Makita cordless drill",
    category_id: "tools",
    price_mode: "fixed",
    price_amount: "3999",
    attributes: { brand: "Makita", condition: "New" },
  })
})

test("seller reviews imported fields and saves the approved draft", async ({ page }) => {
  const requests: Array<{ path: string; body: unknown }> = []
  await mockSellerApi(page, { onRequest: (path, body) => requests.push({ path, body }) })
  await openSellerRoute(page, "/listings")

  await page.getByLabel("Product link").fill("[Drill](https\\://source.example.test/drill?variant=1)")
  await page.getByRole("button", { name: "Import details" }).click()
  await expect(page.getByText("Draft imported. Review the fields, confirm price and availability, then save.")).toBeVisible()
  await expect(page.getByLabel("Product name *")).toHaveValue("Bosch GSB 600 drill")
  await expect(page.getByLabel("Brand")).toHaveValue("Bosch")
  await page.getByLabel("Price (INR)").fill("2599")
  await page.getByRole("button", { name: "Save listing" }).click()

  await expect(page.getByText("Listing created. Add another one below.")).toBeVisible()
  expect(requests.find((entry) => entry.path === "/vendor/listings/import-drafts/draft_1" && (entry.body as { price_amount?: string })?.price_amount === "2599")?.body).toMatchObject({
    title: "Bosch GSB 600 drill",
    category_id: "tools",
    price_mode: "fixed",
  })
})

test("blocked retailer import presents a useful assisted fallback", async ({ page }) => {
  await mockSellerApi(page, { importFailure: "Amazon blocks automatic product imports. Add the product details manually." })
  await openSellerRoute(page, "/listings")

  await page.getByLabel("Product link").fill("https://www.amazon.in/dp/B0GSW3HTWZ")
  await page.getByRole("button", { name: "Import details" }).click()

  await expect(page.getByText("Amazon blocks automatic product imports. Add the product details manually.")).toBeVisible()
  await expect(page.getByRole("heading", { name: "Import needs your help" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Open source page" })).toHaveAttribute("href", "https://www.amazon.in/dp/B0GSW3HTWZ")
  await expect(page.getByRole("button", { name: "Capture screen" })).toBeVisible()
  await expect(page.getByLabel("Product name *")).toBeVisible()
})

test("seller discards an imported draft without creating a listing", async ({ page }) => {
  const requests: string[] = []
  await mockSellerApi(page, { onRequest: (path) => requests.push(path) })
  await openSellerRoute(page, "/listings")

  await page.getByLabel("Product link").fill("https://source.example.test/drill")
  await page.getByRole("button", { name: "Import details" }).click()
  await page.getByRole("button", { name: "Discard draft" }).click()

  await expect(page.getByText("Import discarded.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Create listing" })).toBeVisible()
  expect(requests).toContain("/vendor/listings/import-drafts/draft_1")
})

test("catalog shows only Talaro listings and sends the seller to stock confirmation", async ({ page }) => {
  await mockSellerApi(page, {
    listings: [{
      offer_id: "offer_1",
      product_id: "product_1",
      title: "Makita cordless drill",
      description: "Tool for local pickup.",
      category: { id: "tools", label: "Tools" },
      status: "published",
      price_mode: "fixed",
      price_amount: 3999,
    }],
  })
  await openSellerRoute(page, "/catalog")

  await expect(page.getByRole("heading", { name: "Catalog" })).toBeVisible()
  await expect(page.getByText("Makita cordless drill")).toBeVisible()
  await expect(page.getByText("₹3,999")).toBeVisible()
  await page.getByRole("link", { name: "Confirm stock" }).click()
  await expect(page).toHaveURL(/\/seller\/availability$/)
})

test("seller confirms availability and sees the refreshed status", async ({ page }) => {
  await mockSellerApi(page, {
    availability: [{
      offer_id: "offer_1",
      title: "Makita cordless drill",
      state: "red",
      last_confirmed_at: null,
      report_count: 0,
    }],
  })
  await openSellerRoute(page, "/availability")

  await expect(page.getByRole("cell", { name: "Unconfirmed" })).toBeVisible()
  await page.getByRole("button", { name: "Still available" }).click()
  await expect(page.getByRole("cell", { name: "Confirmed" })).toBeVisible()
  await expect(page.getByText("Never")).not.toBeVisible()
})

test("seller confirms and filters a courtesy hold", async ({ page }) => {
  await mockSellerApi(page, {
    holds: [{
      id: "hold_1",
      token: "token_1",
      status: "requested",
      requested_at: "2026-12-19T09:00:00.000Z",
      buyer_name: "Asha Patel",
      buyer_phone: "+91 90000 00000",
      product: { title: "Makita cordless drill", price: 3999, currency: "inr" },
    }],
  })
  await openSellerRoute(page, "/holds")

  await expect(page.getByText("Asha Patel · +91 90000 00000")).toBeVisible()
  await page.getByRole("button", { name: "Confirm" }).click()
  await expect(page.getByText("Hold confirmed for 24 hours.")).toBeVisible()
  await page.getByLabel("Show").selectOption("confirmed")
  await expect(page.getByRole("cell", { name: "Confirmed" })).toBeVisible()
})
