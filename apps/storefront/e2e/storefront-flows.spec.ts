import { expect, test } from "@playwright/test"

test("buyer discovers a verified local seller and searches its published stock", async ({ page }) => {
  await page.goto("/in/sellers")
  await expect(page.getByRole("heading", { name: "Verified local storefronts" })).toBeVisible()
  await page.getByRole("link", { name: "Apex Tools", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Apex Tools" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Makita cordless drill", exact: true })).toBeVisible()
  await expect(page.getByRole("link", { name: "Chat on WhatsApp" })).toHaveAttribute("href", /wa\.me/)

  await page.goto("/in/search?q=drill&city=Pune")
  await expect(page.getByRole("heading", { name: /Results for “drill” in Pune/ })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Makita cordless drill", exact: true })).toBeVisible()
  await expect(page.getByText("₹3,999")).toBeVisible()
})

test("buyer requests a courtesy hold without checkout or payment", async ({ page }) => {
  await page.goto("/in/s/apex-tools")
  await page.getByRole("button", { name: "24h Hold" }).click()
  await expect(page.getByRole("heading", { name: "Request 24-Hour Hold" })).toBeVisible()
  await page.getByLabel(/Your Name/).fill("Asha Patel")
  await page.getByLabel(/Mobile Number/).fill("9876543210")
  await page.getByRole("button", { name: "Request Hold" }).click()
  await expect(page).toHaveURL(/\/h\/hold_1$/)
  await expect(page.getByRole("heading", { name: "24-Hour Store Hold" })).toBeVisible()
})

test("seller application validates and submits proof", async ({ page }) => {
  await page.goto("/in/become-a-seller")
  await page.getByRole("button", { name: "Submit Seller Application" }).click()
  await expect(page.getByText("Business name is required")).toBeVisible()
  await page.locator("#business_name").fill("Apex Tools")
  await page.locator("#contact_name").fill("Ramesh Kumar")
  await page.locator("#phone").fill("9876543210")
  await page.locator("#city").fill("Pune")
  await page.locator("#pincode").fill("411001")
  await page.locator("#shop_front_photo_url").fill("https://images.test/shop.jpg")
  await page.locator("#bill_book_photo_url").fill("https://images.test/bill.jpg")
  await page.getByRole("button", { name: "Submit Seller Application" }).click()
  await expect(page.getByRole("heading", { name: "Application Submitted" })).toBeVisible()
})
