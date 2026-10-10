import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "DailyOS — Habits, Tasks & Focus",
  description:
    "A calm personal productivity system: daily habits, tasks, Pomodoro focus timers and real analytics.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf6e3" },
    { media: "(prefers-color-scheme: dark)", color: "#1b1810" },
  ],
};

// Local-first app: the shell reads the live clock + browser storage, so it
// streams at request time instead of prerendering at build time.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Suspense
          fallback={
            <div className="flex min-h-dvh items-center justify-center bg-[#faf6e3]">
              <p className="text-sm font-semibold text-[#2e2910]">Loading DailyOS…</p>
            </div>
          }
        >
          <Providers>{children}</Providers>
        </Suspense>
      </body>
    </html>
  );
}
