"use client";

import { cn } from "@/lib/utils";

/**
 * Theme-aware brand mark.
 * - full: black wordmark in light, white wordmark in dark.
 * - mark: compact collapse-rail artwork (white art on dark, black art on light).
 * Swapped with plain CSS classes (see globals.css) — bulletproof in both themes.
 */
export function DeemaLogo({
  className,
  variant = "full",
}: {
  className?: string;
  variant?: "full" | "mark";
}) {
  const lightSrc = variant === "full" ? "/deema-logo.svg" : "/deems-collapse-dark.svg";
  const darkSrc = variant === "full" ? "/deema-logo-light.svg" : "/deema-collapse-light.svg";
  return (
    <span className={cn("inline-flex shrink-0 items-center", className)} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={lightSrc} alt="" className="logo-light-img h-full w-auto" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={darkSrc} alt="" className="logo-dark-img h-full w-auto" />
    </span>
  );
}
