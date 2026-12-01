"use client"

import { Button } from "@/components/atoms/Button/Button"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { getOfferAmount, getOfferStock, type StoreOffer } from "@/lib/helpers/buybox"
import { cn } from "@/lib/utils"

export function OfferContact({
  offer,
  className,
  detailed = false,
}: {
  offer?: StoreOffer
  className?: string
  detailed?: boolean
}) {
  const unavailable = !offer || getOfferAmount(offer) === null || !offer.seller?.handle
  const outOfStock = !unavailable && getOfferStock(offer) <= 0

  if (unavailable || outOfStock) {
    return (
      <Button disabled className={className} data-testid="offer-contact-unavailable">
        {unavailable ? "Not available" : "Out of stock"}
      </Button>
    )
  }

  return (
    <LocalizedClientLink
      className={cn("inline-flex justify-center rounded-sm bg-action px-4 py-3 text-action-on-primary hover:bg-action-hover", className)}
      href={`/s/${offer.seller!.handle}`}
      data-testid="offer-contact-link"
    >
      {detailed ? "Visit seller to contact on WhatsApp" : "Visit seller"}
    </LocalizedClientLink>
  )
}
