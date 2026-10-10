"use client";

import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";
import { AppProvider } from "@/lib/store/app-store";
import { LocaleSync } from "@/components/layout/locale-sync";
import { QuickAddProvider } from "@/components/tasks/quick-add";
import { AppShell } from "@/components/layout/app-shell";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <AppProvider>
        <LocaleSync />
        <QuickAddProvider>
          <AppShell>{children}</AppShell>
        </QuickAddProvider>
      </AppProvider>
    </ThemeProvider>
  );
}
