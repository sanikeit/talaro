import { expect, test, type Page, type Route } from "@playwright/test"

const adminToken = "eyJhbGciOiJub25lIn0.eyJpZCI6ImFkbWluXzEifQ."
const templates = { categories: [{ id: "tools", label: "Tools", attributes: ["brand"] }], attributes: { brand: "Brand" } }

async function reply(route: Route, body: unknown, status = 200) {
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) })
}

async function openAdmin(page: Page, path: string) {
  await page.addInitScript((token) => localStorage.setItem("mercur_admin_auth_token", token), adminToken)
  await page.goto(`/dashboard${path}`)
}

async function mockAdminApi(page: Page, onRequest?: (path: string, body: unknown) => void) {
  const application = {
    id: "request_1", business_name: "Apex Tools", contact_name: "Ramesh Kumar", phone: "9876543210",
    city: "Pune", pincode: "411001", shop_front_photo_url: "https://images.test/shop.jpg",
    bill_book_photo_url: "https://images.test/bill.jpg", status: "pending",
  }
  const listing = {
    product_id: "product_1", offer_id: "offer_1", seller_id: "seller_1", seller_name: "Apex Tools",
    title: "Makita drill", description: "Cordless drill", image_url: "https://images.test/drill.jpg",
    status: "published", category_id: "tools", attributes: { brand: "Makita" }, price_mode: "fixed",
    price_amount: 3999, price_display_amount: 3999, currency: "inr", created_at: null,
  }
  await page.route("http://localhost:9000/admin/**", async (route) => {
    const path = new URL(route.request().url()).pathname
    const body = route.request().postDataJSON?.() ?? null
    onRequest?.(path, body)
    if (path === "/admin/users/me") return reply(route, { user: { id: "admin_1", email: "admin@example.test", permissions: null } })
    if (path === "/admin/seller-requests") return reply(route, { seller_requests: [application], count: 1 })
    if (path === "/admin/seller-requests/request_1/approve") {
      application.status = "approved"
      return reply(route, { seller_request: application, invite: { code: "TALARO-INVITE", expires_at: "2027-01-01T00:00:00.000Z" } })
    }
    if (path === "/admin/seller-requests/request_1/reject") {
      application.status = "rejected"
      return reply(route, { seller_request: application })
    }
    if (path === "/admin/listings") return reply(route, { listings: [listing] })
    if (path === "/admin/listings/templates") return reply(route, templates)
    if (path === "/admin/listings/product_1") return reply(route, { listing, actions: [] })
    if (path === "/admin/listings/product_1/moderate") {
      listing.status = (body as { status?: string })?.status ?? listing.status
      return reply(route, { listing })
    }
    return reply(route, { message: `Unhandled admin request: ${path}` }, 404)
  })
}

test("admin approves a verified seller application and receives an invite", async ({ page }) => {
  await mockAdminApi(page)
  await openAdmin(page, "/seller-applications")
  await expect(page.getByRole("heading", { name: "Seller applications" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Apex Tools" })).toBeVisible()
  await page.getByRole("button", { name: "Approve and create invite" }).click()
  await expect(page.getByText("No applications found")).toBeVisible()
  await expect(page.getByText("TALARO-INVITE")).toBeVisible()
})

test("admin must give a reason before hiding a listing", async ({ page }) => {
  const requests: Array<{ path: string; body: unknown }> = []
  await mockAdminApi(page, (path, body) => requests.push({ path, body }))
  await openAdmin(page, "/listing-moderation")
  await page.getByText("Makita drill").first().click()
  await expect(page.getByRole("heading", { name: "Correct public information" })).toBeVisible()
  await page.getByRole("button", { name: "Hide listing" }).click()
  await expect(page.getByText("Enter a reason before hiding this listing.")).toBeVisible()
  await page.getByLabel("Moderation note").fill("Product is no longer available")
  await page.getByRole("button", { name: "Hide listing" }).click()
  await expect(page.getByText("Listing hidden.")).toBeVisible()
  expect(requests.find((entry) => entry.path === "/admin/listings/product_1/moderate")?.body).toMatchObject({
    status: "draft", reason: "Product is no longer available",
  })
})
