import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "@dawod/thmanyah-font-web/sans.css";
import "@dawod/thmanyah-font-web/serif-display.css";
import "./globals.css";
import { Providers } from "@/components/providers";
import { DeemaLoader } from "@/components/ui/deema-loader";

export const metadata: Metadata = {
  title: "Deema — Habits, Tasks & Focus",
  description:
    "A calm personal productivity system: daily habits, tasks, Pomodoro focus timers and real analytics.",
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5efe1" },
    { media: "(prefers-color-scheme: dark)", color: "#150d07" },
  ],
};

// Local-first app: the shell reads the live clock + browser storage, so it
// streams at request time instead of prerendering at build time.
export default function RootLayout({ children }: LayoutProps<"/">) {
  // Default to Arabic/RTL on first paint; LocaleSync corrects from stored prefs.
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body>
        <Suspense
          fallback={
            <div className="flex min-h-dvh items-center justify-center bg-background">
              <DeemaLoader />
            </div>
          }
        >
          <Providers>{children}</Providers>
        </Suspense>
      </body>
    </html>
  );
}
