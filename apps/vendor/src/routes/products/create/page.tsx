import { Navigate } from "react-router-dom"

// Replaces Mercur's generic multi-step product wizard. Talaro's listing flow
// creates the product together with its seller offer and availability record.
export const handle = {
  breadcrumb: "Add product",
  permissions: "products:edit",
}

export default function ProductCreateRedirect() {
  return <Navigate to="/listings" replace />
}
