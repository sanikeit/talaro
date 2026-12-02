"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils";

interface ResilientImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  width?: number;
  height?: number;
  priority?: boolean;
  fallback?: React.ReactNode;
}

export function ResilientImage({
  src,
  alt,
  className,
  width,
  height,
  priority = false,
  fallback,
}: ResilientImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const cleanSrc = src?.trim() || "";
  const showFallback = !cleanSrc || failedSrc === cleanSrc;

  if (showFallback) {
    return <>{fallback ?? null}</>;
  }

  return (
    <img
      src={cleanSrc}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      onError={() => setFailedSrc(cleanSrc)}
      className={cn("block", className)}
    />
  );
}

const MONOGRAM_PALETTES = [
  "bg-[#efe5dc] text-[#9a3412] dark:bg-[#3a2216] dark:text-[#fdba74]",
  "bg-[#e3ebe4] text-[#166534] dark:bg-[#182e20] dark:text-[#86efac]",
  "bg-[#e6e8f0] text-[#3730a3] dark:bg-[#1e2238] dark:text-[#a5b4fc]",
  "bg-[#f2ead8] text-[#92400e] dark:bg-[#332712] dark:text-[#fcd34d]",
];

export function SellerMonogram({
  name,
  className,
  textClassName,
}: {
  name: string;
  className?: string;
  textClassName?: string;
}) {
  const initials = (name || "S")
    .trim()
    .split(/\s+/)
    .map((word) => word[0] || "")
    .slice(0, 2)
    .join("")
    .toUpperCase();

  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  const palette = MONOGRAM_PALETTES[hash % MONOGRAM_PALETTES.length];

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex h-full w-full items-center justify-center font-semibold tracking-tight select-none",
        palette,
        className
      )}
    >
      <span className={cn("text-base", textClassName)}>{initials}</span>
    </div>
  );
}
