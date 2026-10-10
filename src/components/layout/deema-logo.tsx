"use client";

import { cn } from "@/lib/utils";

/**
 * Theme-aware brand mark: black artwork on light, white artwork on dark.
 * Swapped with plain CSS classes (see globals.css) — no FOUC tricks needed
 * since both files are tiny inline-ready SVGs.
 */
export function DeemaLogo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center", className)} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/deema-logo.svg" alt="" className="logo-light-img h-full w-auto" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/deema-logo-light.svg" alt="" className="logo-dark-img h-full w-auto" />
    </span>
  );
}
