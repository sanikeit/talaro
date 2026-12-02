"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Handshake, Image as ImageIcon, Loader2, X } from "lucide-react";
import { useLocale } from "@/components/providers/Locale/LocaleProvider";
import { ResilientImage } from "@/components/common/ResilientImage";

interface HoldModalProps {
  isOpen: boolean;
  onClose: () => void;
  offerId: string;
  productTitle: string;
  productThumbnail?: string | null;
  price: number | string;
  sellerName: string;
  sellerCity?: string | null;
  embedded?: boolean;
}

export const HoldModal: React.FC<HoldModalProps> = ({
  isOpen,
  onClose,
  offerId,
  productTitle,
  productThumbnail,
  price,
  sellerName,
  sellerCity,
  embedded = false,
}) => {
  const router = useRouter();
  const locale = useLocale();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const nameInputId = useId();
  const phoneInputId = useId();

  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (embedded) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen, embedded]);

  if (!isOpen) return null;

  const formattedPrice =
    typeof price === "number" ? `₹${price.toLocaleString("en-IN")}` : `₹${price}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:9000";
      const res = await fetch(`${apiUrl}/public/holds`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          offer_id: offerId,
          buyer_name: buyerName.trim(),
          buyer_phone: buyerPhone.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to request hold");
      }

      try {
        const stored = localStorage.getItem("talaro_active_holds");
        const list = stored ? JSON.parse(stored) : [];
        list.push({
          token: data.token,
          title: productTitle,
          seller: sellerName,
          expires_at: data.expires_at,
        });
        localStorage.setItem("talaro_active_holds", JSON.stringify(list));
      } catch {}

      if (data.whatsapp_url) {
        window.open(data.whatsapp_url, "_blank", "noopener,noreferrer");
      }

      onClose();
      router.push(`/${locale}/h/${data.token}`);
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const innerContent = (
    <div className="relative w-full">
      <button
        type="button"
        onClick={onClose}
        disabled={loading}
        className="absolute -top-1 -right-1 inline-flex h-9 w-9 items-center justify-center rounded-utility text-ink-secondary hover:bg-component-primary hover:text-ink transition-colors"
        aria-label="Close hold modal"
      >
        <X size={18} aria-hidden="true" />
      </button>

      <div className="flex items-center gap-2.5 mb-4 pr-8">
        <span className="h-2.5 w-2.5 rounded-pill bg-[var(--brand-accent)] shrink-0" />
        <h2 id={titleId} className="heading-md text-ink">
          Request 24-Hour Hold
        </h2>
      </div>

      <div className="flex items-center gap-3 p-3 rounded-card border border-border bg-component-primary mb-4">
        <div className="w-14 h-14 rounded-utility border border-border bg-surface overflow-hidden flex items-center justify-center shrink-0">
          <ResilientImage
            src={productThumbnail}
            alt={productTitle}
            className="w-full h-full object-cover"
            fallback={<ImageIcon size={20} aria-hidden="true" className="text-ink-secondary" />}
          />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-ink text-sm truncate">{productTitle}</h3>
          <p className="text-xs text-ink-secondary truncate">
            {sellerName} {sellerCity ? `· ${sellerCity}` : ""}
          </p>
          <p className="text-sm font-bold text-price tabular-nums mt-0.5">{formattedPrice}</p>
        </div>
      </div>

      <div className="rounded-card border border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] p-3.5 text-xs mb-4 leading-relaxed">
        <div className="flex items-center gap-1.5 font-semibold text-accent-text mb-1">
          <Handshake size={14} aria-hidden="true" />
          <span>How Courtesy Holds Work</span>
        </div>
        <p className="text-ink-secondary">
          The shopkeeper receives a WhatsApp notification to reserve this item for 24 hours. Zero online payment—pay right at the counter when you collect.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 p-3 rounded-card bg-negative-secondary border border-negative-secondary text-xs text-negative-on-secondary font-medium"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor={nameInputId}
            className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1.5"
          >
            Your Name <span className="text-negative">*</span>
          </label>
          <input
            id={nameInputId}
            name="buyer_name"
            type="text"
            required
            disabled={loading}
            value={buyerName}
            onChange={(e) => setBuyerName(e.target.value)}
            placeholder="e.g. Rajesh Kumar"
            autoComplete="name"
            className="talaro-input"
          />
        </div>

        <div>
          <label
            htmlFor={phoneInputId}
            className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1.5"
          >
            Mobile Number (WhatsApp) <span className="text-negative">*</span>
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-3.5 text-sm text-ink-secondary font-medium select-none">
              +91
            </span>
            <input
              id={phoneInputId}
              name="buyer_phone"
              type="tel"
              inputMode="numeric"
              required
              disabled={loading}
              value={buyerPhone}
              onChange={(e) => setBuyerPhone(e.target.value)}
              placeholder="9876543210"
              maxLength={10}
              autoComplete="tel-national"
              className="talaro-input pl-12 tabular-nums"
            />
          </div>
          <p className="text-[11px] text-ink-secondary mt-1">
            10-digit number used by the shopkeeper to verify you at pickup.
          </p>
        </div>

        <div className="pt-2 flex items-center gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="talaro-secondary-action flex-1"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="talaro-accent-action flex-1 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 size={15} aria-hidden="true" className="animate-spin" />
                <span>Requesting...</span>
              </>
            ) : (
              <span>Request Hold</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );

  if (embedded) {
    return innerContent;
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!loading) onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !loading) {
          onClose();
        }
      }}
      className="seller-hold-dialog m-auto w-[calc(100%-2rem)] max-w-md rounded-card border border-border bg-surface text-ink p-6 shadow-card-hover"
    >
      {innerContent}
    </dialog>
  );
};
