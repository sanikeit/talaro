import { defineNavigationConfig } from "@mercurjs/dashboard-sdk";

export default defineNavigationConfig({
  items: [
    { id: "orders", hidden: true },
    { id: "payouts", hidden: true },
    { id: "customers", hidden: true },
    { id: "customer-groups", hidden: true },
    { id: "products", hidden: true },
    { id: "inventory", hidden: true },
    { id: "promotions", hidden: true },
    { id: "campaigns", hidden: true },
    { id: "price-lists", hidden: true },
    { id: "reviews", hidden: true },
    { id: "reservations", hidden: true },
    { id: "settings/locations", hidden: true },
  ],
});
