"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CheckSquare,
  Flame,
  Home,
  Plus,
  Repeat2,
  Settings,
  Timer,
} from "lucide-react";
import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { todayKey } from "@/domain/dates";
import { dailyCompletionRate } from "@/domain/habits";
import { calculateStreak } from "@/domain/streak";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";

export function useNavItems() {
  const { t } = useT();
  return [
    { href: "/", label: t.nav.overview, icon: Home },
    { href: "/tasks", label: t.nav.tasks, icon: CheckSquare },
    { href: "/habits", label: t.nav.habits, icon: Repeat2 },
    { href: "/focus", label: t.nav.focus, icon: Timer },
    { href: "/analytics", label: t.nav.analytics, icon: BarChart3 },
    { href: "/settings", label: t.nav.settings, icon: Settings },
  ];
}

export function useTodaySummary() {
  const { habits, completions } = useApp();
  return useMemo(() => {
    const today = todayKey();
    const rate = dailyCompletionRate(habits, completions, today);
    const streak = calculateStreak(habits, completions, today);
    return { rate, streak };
  }, [habits, completions]);
}

export function Sidebar({ onAddTask }: { onAddTask: () => void }) {
  const pathname = usePathname();
  const { t, num } = useT();
  const NAV = useNavItems();
  const { rate, streak } = useTodaySummary();
  return (
    <aside className="hidden w-64 shrink-0 flex-col gap-4 border-r bg-card p-4 text-card-foreground md:flex">
      <Link href="/" className="flex items-center gap-2 px-1">
        <span className="font-display flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-lg font-black text-primary-foreground">
          D
        </span>
        <span className="font-display text-lg font-bold tracking-tight">{t.appName}</span>
      </Link>

      <Button variant="accent" onClick={onAddTask} className="w-full">
        <Plus size={16} /> {t.common.addTask}
      </Button>

      <nav aria-label="Primary" className="flex flex-col gap-1">
        {NAV.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-primary text-primary-foreground" : "hover:bg-secondary",
              )}
            >
              <item.icon size={18} aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-2 rounded-xl bg-secondary p-3">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Flame size={14} className="text-accent" aria-hidden />
          {t.overview.streak}: {streak.hasRequiredHabits ? `${num(streak.current)} ${t.overview.dayStreak}` : t.habits.noStreakTitle}
        </div>
        <p className="text-[11px] text-muted-foreground">
          {rate.total === 0
            ? t.overview.noHabitsToday
            : `${num(rate.done)} ${t.overview.of} ${num(rate.total)} ${t.overview.habitsDone}`}
        </p>
        <Link href="/habits" className="text-[11px] font-medium text-primary underline-offset-2 hover:underline">
          {t.overview.heatmap}
        </Link>
      </div>
    </aside>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const NAV = useNavItems();
  const items = NAV.slice(0, 5);
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {items.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium",
              active ? "text-primary" : "text-muted-foreground",
            )}
          >
            <item.icon size={20} aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
