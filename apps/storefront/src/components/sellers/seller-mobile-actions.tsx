"use client";

import { useEffect, useRef, useState } from "react";
import { HoldModal } from "@/components/hold/hold-modal";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import type { ProductItem } from "./product-card";
import type { SellerDetail } from "./seller-detail-content";
import { StickyActionBar } from "./sticky-action-bar";

export function SellerMobileActions({
  seller,
  products,
}: {
  seller: SellerDetail;
  products: ProductItem[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState("");
  const choices = products.flatMap((product) =>
    product.is_held
      ? []
      : (product.offers || [])
          .filter((offer) => !offer.is_held)
          .map((offer) => ({ product, offer }))
  );
  const choice = choices.find((item) => item.offer.id === selected);
  const whatsappUrl = buildWhatsAppLink(seller.whatsapp_phone || seller.phone);

  const close = () => {
    dialog.current?.close();
    setSelected("");
  };

  useEffect(() => {
    if (selected && dialog.current?.open) {
      dialog.current.querySelector<HTMLInputElement>("input")?.focus();
    }
  }, [selected]);

  return (
    <>
      <StickyActionBar
        sellerPhone={seller.phone}
        sellerName={seller.name}
        onHoldClick={
          choices.length
            ? () => {
                setSelected(choices.length === 1 ? choices[0].offer.id : "");
                dialog.current?.showModal();
              }
            : undefined
        }
        onWhatsAppClick={
          whatsappUrl
            ? () => {
                window.open(whatsappUrl, "_blank", "noopener,noreferrer");
              }
            : undefined
        }
      />
      <dialog
        ref={dialog}
        onCancel={close}
        aria-label="Request a product hold"
        className="seller-hold-dialog rounded-card border border-border bg-surface text-ink p-6 w-[calc(100%-2rem)] max-w-md shadow-card-hover"
      >
        {choice ? (
          <HoldModal
            isOpen
            embedded
            onClose={close}
            offerId={choice.offer.id}
            productTitle={choice.product.title}
            productThumbnail={choice.product.thumbnail}
            price={choice.offer.price}
            sellerName={seller.name}
            sellerCity={seller.city}
          />
        ) : (
          <div className="flex flex-col gap-4">
            <label htmlFor="sticky-hold-product" className="heading-sm text-ink">
              Choose an item to hold
            </label>
            <select
              id="sticky-hold-product"
              value=""
              onChange={(event) => setSelected(event.target.value)}
              className="talaro-input min-h-[44px]"
            >
              <option value="" disabled>
                Select an item
              </option>
              {choices.map(({ product, offer }) => (
                <option key={offer.id} value={offer.id}>
                  {product.title} — ₹{offer.price.toLocaleString("en-IN")}
                </option>
              ))}
            </select>
            <button type="button" onClick={close} className="talaro-secondary-action">
              Cancel
            </button>
          </div>
        )}
      </dialog>
    </>
  );
}
