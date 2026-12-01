import { Suspense } from "react"

import { RouteFallback } from "@/components/molecules/RouteFallback/RouteFallback"

export default function UserLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="-mt-6">
      <Suspense fallback={<RouteFallback />}>
        {children}
      </Suspense>
    </div>
  )
}
