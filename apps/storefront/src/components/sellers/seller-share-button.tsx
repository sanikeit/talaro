"use client";

import { useState } from "react";
import { Check, Share2, MessageCircle } from "lucide-react";
import { toast } from "@/lib/helpers/toast";

interface SellerShareButtonProps {
  sellerName: string;
  handle: string;
  className?: string;
  compact?: boolean;
}

export function SellerShareButton({
  sellerName,
  handle,
  className = "",
  compact = false,
}: SellerShareButtonProps) {
  const [copied, setCopied] = useState(false);

  const getShareUrl = () => {
    if (typeof window !== "undefined") {
      return window.location.href;
    }
    return `https://talaro.com/s/${handle}`;
  };

  const handleCopyLink = async () => {
    const url = getShareUrl();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = url;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }

      setCopied(true);
      toast.success({
        title: "Link copied",
        description: "Storefront link copied to your clipboard.",
      });

      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      toast.error({
        title: "Could not copy link",
        description: "Please copy the URL from your browser address bar.",
      });
    }
  };

  const shareText = `Check out ${sellerName} on Talaro: ${getShareUrl()}`;
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={handleCopyLink}
        className={`inline-flex items-center justify-center gap-1.5 rounded-utility border border-border bg-surface text-ink hover:bg-component-primary-hover font-medium transition-colors ${
          compact ? "min-h-[40px] px-3 text-xs" : "min-h-[44px] px-4 text-sm"
        }`}
        aria-label="Copy storefront link"
      >
        {copied ? (
          <>
            <Check size={15} aria-hidden="true" className="text-verified" />
            <span className="text-verified font-semibold">Copied</span>
          </>
        ) : (
          <>
            <Share2 size={15} aria-hidden="true" className="text-ink-secondary" />
            <span>Share</span>
          </>
        )}
      </button>

      <a
        href={whatsappShareUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center justify-center rounded-utility border border-border bg-surface text-[var(--whatsapp-bg)] hover:bg-component-primary-hover transition-colors ${
          compact ? "min-h-[40px] min-w-[40px]" : "min-h-[44px] min-w-[44px]"
        }`}
        aria-label="Share storefront on WhatsApp"
      >
        <MessageCircle size={16} aria-hidden="true" />
      </a>
    </div>
  );
}
