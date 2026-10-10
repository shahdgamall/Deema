"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Plus } from "lucide-react";
import { useNavItems, BottomNav, Sidebar } from "@/components/layout/nav";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LocaleToggle } from "@/components/layout/locale-toggle";
import { QuoteStrip } from "@/components/layout/quote-strip";
import { useQuickAdd } from "@/components/tasks/quick-add";
import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";
import { formatDisplayDate, todayKey } from "@/domain/dates";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { t, locale } = useT();
  const NAV = useNavItems();
  const { openAdd } = useQuickAdd();
  const current = NAV.find((n) => (n.href === "/" ? pathname === "/" : pathname.startsWith(n.href)));
  const today = todayKey();

  return (
    <div className="flex min-h-dvh">
      <Sidebar onAddTask={openAdd} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-3">
            <div className="min-w-0 flex-1">
              <h1 className="font-display truncate text-xl font-bold">{current?.label ?? t.appName}</h1>
              <p className="text-xs text-muted-foreground">{formatDisplayDate(today, locale)}</p>
            </div>
            <div className="hidden max-w-xs flex-1 sm:block">
              <QuoteStrip />
            </div>
            <LocaleToggle />
            <Button variant="accent" size="icon" onClick={openAdd} aria-label={t.header.quickAdd}>
              <Plus size={18} />
            </Button>
            <ThemeToggle />
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground"
              title={t.header.profileTitle}
              aria-label={t.header.profile}
            >
              U
            </span>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-4 md:pb-10">
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
