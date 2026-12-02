"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Clock,
  Image as ImageIcon,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink";
import { ResilientImage } from "@/components/common/ResilientImage";

interface HoldPassData {
  id: string;
  token: string;
  status: "requested" | "confirmed" | "rejected" | "expired" | "cancelled" | "picked_up";
  requested_at: string;
  responded_at?: string | null;
  expires_at?: string | null;
  rejection_reason?: string | null;
  buyer_name: string;
  buyer_phone: string;
  can_cancel: boolean;
  product: {
    title: string;
    thumbnail: string | null;
    price: number | null;
    currency: string;
  };
  seller: {
    name: string;
    handle: string | null;
    phone: string | null;
    address_line: string | null;
    city: string | null;
    pincode: string | null;
  };
}

export const HoldPassContent: React.FC<{ token: string }> = ({ token }) => {
  const [data, setData] = useState<HoldPassData | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<string>("");

  const fetchPass = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:9000";
      const res = await fetch(`${apiUrl}/public/holds/${token}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error("Hold pass not found or invalid link.");
      }
      const json = await res.json();
      setData(json);
    } catch (err: any) {
      setError(err.message || "Failed to load hold pass.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPass();
  }, [token]);

  useEffect(() => {
    if (!data?.expires_at || data.status !== "confirmed") return;

    const updateTimer = () => {
      const diff = new Date(data.expires_at!).getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeft("Expired");
        return;
      }
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [data]);

  const handleCancel = async () => {
    if (!confirm("Are you sure you want to cancel this courtesy hold?")) return;
    setCancelling(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:9000";
      const res = await fetch(`${apiUrl}/public/holds/${token}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Cancelled by buyer" }),
      });
      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.message || "Failed to cancel hold");
      }
      await fetchPass();
    } catch (err: any) {
      alert(err.message || "Failed to cancel hold");
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <main className="talaro-page flex-1 min-h-[70vh] flex flex-col items-center justify-center p-4">
        <Loader2 size={28} aria-hidden="true" className="animate-spin text-accent-text mb-3" />
        <p className="text-ink-secondary text-sm">Loading courtesy pass...</p>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="talaro-page flex-1 min-h-[70vh] flex items-center justify-center p-4">
        <div className="talaro-card max-w-md w-full p-8 text-center">
          <div className="w-12 h-12 rounded-pill bg-negative-secondary text-negative-on-secondary flex items-center justify-center mx-auto mb-4">
            <AlertTriangle size={22} aria-hidden="true" />
          </div>
          <h1 className="heading-md text-ink mb-1">Pass Unavailable</h1>
          <p className="text-md text-ink-secondary mb-6">
            {error || "Could not find this hold pass."}
          </p>
          <LocalizedClientLink href="/sellers" className="talaro-primary-action">
            Explore Local Storefronts
          </LocalizedClientLink>
        </div>
      </main>
    );
  }

  const statusConfig = {
    requested: {
      badgeClass: "bg-stale-bg text-stale",
      badgeText: "Awaiting Confirmation",
      heading: "Request sent to shopkeeper",
      desc: "The merchant has been notified on WhatsApp and has 4 hours to confirm your hold.",
    },
    confirmed: {
      badgeClass: "bg-verified-bg text-verified",
      badgeText: "Active Hold (24h)",
      heading: "Item reserved for 24 hours",
      desc: "Show this pass when visiting the shop counter. Pay directly in-store upon pickup.",
    },
    picked_up: {
      badgeClass: "bg-[var(--brand-accent-soft)] text-accent-text",
      badgeText: "Picked Up",
      heading: "Purchase completed in store",
      desc: "This courtesy hold was picked up. Thank you for shopping locally on Talaro.",
    },
    rejected: {
      badgeClass: "bg-negative-secondary text-negative-on-secondary",
      badgeText: "Declined",
      heading: "Hold request declined",
      desc: data.rejection_reason || "The merchant is unable to reserve this item right now.",
    },
    expired: {
      badgeClass: "bg-component-primary text-ink-secondary border border-border",
      badgeText: "Expired",
      heading: "Hold window expired",
      desc: "The 24-hour reservation window has ended. Message the shop to check current stock.",
    },
    cancelled: {
      badgeClass: "bg-component-primary text-ink-secondary border border-border",
      badgeText: "Cancelled",
      heading: "Hold cancelled",
      desc: "This reservation request was cancelled by you.",
    },
  }[data.status] || {
    badgeClass: "bg-component-primary text-ink-secondary border border-border",
    badgeText: data.status.toUpperCase(),
    heading: `Hold status: ${data.status}`,
    desc: "",
  };

  const sellerPhoneDigits = (data.seller.phone || "").replace(/\D/g, "");

  return (
    <main className="talaro-page flex-1 py-10 px-4">
      <div className="max-w-xl mx-auto">
        <div className="talaro-card overflow-hidden">
          {/* Ticket Header */}
          <div className="bg-action text-action-on-primary p-6 flex items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-semibold tracking-[0.14em] uppercase opacity-75 block mb-1">
                Talaro Courtesy Pass
              </span>
              <h1 className="heading-md">24-Hour Store Hold</h1>
            </div>
            <span className={`px-3 py-1 rounded-pill text-xs font-bold shrink-0 ${statusConfig.badgeClass}`}>
              {statusConfig.badgeText}
            </span>
          </div>

          {/* Status Banner */}
          <div className="p-6 border-b border-border bg-component-primary/60">
            <h2 className="heading-sm text-ink mb-1">{statusConfig.heading}</h2>
            <p className="text-sm text-ink-secondary leading-relaxed">{statusConfig.desc}</p>

            {data.status === "confirmed" && timeLeft && (
              <div className="mt-3.5 inline-flex items-center gap-2 rounded-pill bg-verified-bg px-3.5 py-1.5 text-verified text-xs font-semibold tabular-nums">
                <Clock size={14} aria-hidden="true" />
                <span>Expires in {timeLeft}</span>
              </div>
            )}
          </div>

          {/* Reserved Product */}
          <div className="p-6 border-b border-border">
            <p className="text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.12em] mb-3">
              Reserved Item
            </p>
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-utility border border-border bg-component-primary overflow-hidden flex items-center justify-center shrink-0">
                <ResilientImage
                  src={data.product.thumbnail}
                  alt={data.product.title}
                  className="w-full h-full object-cover"
                  fallback={<ImageIcon size={22} aria-hidden="true" className="text-ink-secondary" />}
                />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="heading-sm text-ink">{data.product.title}</h3>
                <p className="text-lg font-bold text-price tabular-nums mt-0.5">
                  {data.product.price
                    ? `₹${data.product.price.toLocaleString("en-IN")}`
                    : "Price in store"}
                </p>
              </div>
            </div>
          </div>

          {/* Store Location */}
          <div className="p-6 border-b border-border bg-component-primary/35">
            <p className="text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.12em] mb-3">
              Merchant Counter
            </p>
            <div className="space-y-1">
              <h4 className="heading-sm text-ink">{data.seller.name}</h4>
              {data.seller.address_line && (
                <p className="text-xs text-ink-secondary">{data.seller.address_line}</p>
              )}
              {(data.seller.city || data.seller.pincode) && (
                <p className="inline-flex items-center gap-1 text-xs text-ink-secondary">
                  <MapPin size={12} aria-hidden="true" className="text-accent-text" />
                  <span>
                    {[data.seller.city, data.seller.pincode].filter(Boolean).join(" – ")}
                  </span>
                </p>
              )}
            </div>

            <div className="mt-4 flex items-center gap-2.5">
              {data.seller.phone && (
                <a
                  href={`tel:${data.seller.phone}`}
                  className="talaro-secondary-action flex-1"
                >
                  <Phone size={15} aria-hidden="true" />
                  <span>Call Shop</span>
                </a>
              )}
              {sellerPhoneDigits && (
                <a
                  href={`https://wa.me/${sellerPhoneDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="talaro-whatsapp-action flex-1"
                >
                  <MessageCircle size={15} aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
              )}
            </div>
          </div>

          {/* Buyer Summary */}
          <div className="p-6 border-b border-border flex items-center justify-between text-xs">
            <div>
              <span className="block text-ink-secondary">Reserved for</span>
              <span className="font-semibold text-ink text-sm">{data.buyer_name}</span>
            </div>
            <div className="text-right">
              <span className="block text-ink-secondary">Phone</span>
              <span className="font-semibold text-ink text-sm tabular-nums">{data.buyer_phone}</span>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-6 bg-component-primary/50 flex flex-col gap-3">
            {data.can_cancel && (
              <button
                type="button"
                onClick={handleCancel}
                disabled={cancelling}
                className="w-full min-h-[42px] rounded-utility border border-negative-secondary bg-negative-secondary text-xs font-semibold text-negative-on-secondary hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {cancelling ? "Cancelling hold..." : "Cancel Hold Request"}
              </button>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <LocalizedClientLink href="/search" className="talaro-secondary-action text-xs">
                Search Stock
              </LocalizedClientLink>
              <LocalizedClientLink href="/sellers" className="talaro-secondary-action text-xs">
                All Storefronts
              </LocalizedClientLink>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};
