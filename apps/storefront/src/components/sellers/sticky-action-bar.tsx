"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import "./sticky-action-bar.css";

export interface StickyActionBarProps {
  sellerPhone: string | null;
  sellerName: string;
  onHoldClick?: () => void;
  onWhatsAppClick?: () => void;
}

export function StickyActionBar({
  sellerPhone,
  sellerName,
  onHoldClick,
  onWhatsAppClick,
}: StickyActionBarProps) {
  const reduceMotion = useReducedMotion();
  const bar = useRef<HTMLElement>(null);

  useEffect(() => {
    const revealFocus = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !bar.current || bar.current.contains(target)) return;
      if (!bar.current.getClientRects().length || target.closest("dialog")) return;
      const bounds = target.getBoundingClientRect();
      if (bounds.bottom > bar.current.getBoundingClientRect().top) {
        target.scrollIntoView({ block: "center", behavior: "instant" });
      }
    };
    document.addEventListener("focusin", revealFocus);
    document.documentElement.classList.add("has-seller-action-bar");
    return () => {
      document.removeEventListener("focusin", revealFocus);
      document.documentElement.classList.remove("has-seller-action-bar");
    };
  }, []);

  const button =
    "seller-sticky-button inline-flex min-h-[44px] min-w-0 items-center justify-center rounded-utility px-2 text-[0.875rem] font-semibold disabled:cursor-not-allowed disabled:opacity-45";

  return (
    <motion.nav
      ref={bar}
      aria-label={`Contact ${sellerName}`}
      className="seller-sticky-bar fixed bottom-0 left-0 right-0 z-40 grid grid-cols-3 gap-2 px-4 pt-3 md:hidden font-sans"
      initial={reduceMotion ? false : { y: 100 }}
      animate={{ y: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
    >
      <button
        type="button"
        className={`${button} bg-[var(--whatsapp-bg)] text-white`}
        disabled={!onWhatsAppClick}
        onClick={onWhatsAppClick}
      >
        WhatsApp
      </button>
      {sellerPhone ? (
        <a
          className={`${button} seller-sticky-call`}
          href={`tel:${sellerPhone.replace(/[^+\d]/g, "")}`}
        >
          Call
        </a>
      ) : (
        <button type="button" className={`${button} seller-sticky-call`} disabled>
          Call
        </button>
      )}
      <button
        type="button"
        className={`${button} seller-sticky-hold`}
        disabled={!onHoldClick}
        onClick={onHoldClick}
      >
        24h Hold
      </button>
    </motion.nav>
  );
}
