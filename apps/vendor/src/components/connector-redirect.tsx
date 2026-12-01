import { Navigate } from "react-router-dom";

/** Redirects disabled main vendor routes cleanly to the active catalog view. */
export function RedirectToProducts() {
  return <Navigate to="/products" replace />;
}

/** Redirects disabled location settings cleanly to store settings. */
export function RedirectToStoreSettings() {
  return <Navigate to="/settings/store" replace />;
}
