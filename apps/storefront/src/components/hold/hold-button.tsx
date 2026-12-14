"use client";

import React, { useState } from "react";
import { Clock } from "lucide-react";
import { HoldModal } from "./hold-modal";

interface HoldButtonProps {
  offerId: string;
  productTitle: string;
  productThumbnail?: string | null;
  price: number | string;
  sellerName: string;
  sellerCity?: string | null;
  isHeld?: boolean;
}

export const HoldButton: React.FC<HoldButtonProps> = ({
  offerId,
  productTitle,
  productThumbnail,
  price,
  sellerName,
  sellerCity,
  isHeld = false,
}) => {
  const [modalOpen, setModalOpen] = useState(false);

  if (isHeld) {
    return (
      <button
        type="button"
        disabled
        title="This item is currently reserved on courtesy hold by another buyer."
        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-utility border border-border bg-component-primary px-3 py-2 text-xs font-semibold text-ink-secondary cursor-not-allowed opacity-85"
      >
        <Clock size={13} aria-hidden="true" />
        <span>Held (24h)</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        disabled={!offerId}
        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-utility border border-border bg-surface px-3 py-2 text-xs font-semibold text-ink hover:bg-component-primary-hover transition-colors"
      >
        <Clock size={13} aria-hidden="true" className="text-accent-text" />
        <span>24h Hold</span>
      </button>

      <HoldModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        offerId={offerId}
        productTitle={productTitle}
        productThumbnail={productThumbnail}
        price={price}
        sellerName={sellerName}
        sellerCity={sellerCity}
      />
    </>
  );
};
