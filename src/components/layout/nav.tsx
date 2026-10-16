"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CheckSquare,
  Flame,
  GraduationCap,
  Heart,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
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
import { DeemaLogo } from "@/components/layout/deema-logo";
import { Button } from "@/components/ui/button";

export function useNavItems() {
  const { t } = useT();
  return [
    { href: "/", label: t.nav.overview, icon: Home },
    { href: "/tasks", label: t.nav.tasks, icon: CheckSquare },
    { href: "/habits", label: t.nav.habits, icon: Repeat2 },
    { href: "/learn", label: t.learn.title, icon: GraduationCap },
    { href: "/focus", label: t.nav.focus, icon: Timer },
    { href: "/analytics", label: t.nav.analytics, icon: BarChart3 },
    { href: "/settings", label: t.nav.settings, icon: Settings },
    { href: "/zikr", label: t.nav.zikr, icon: Heart },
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
  const { preferences, updatePreferences } = useApp();
  const NAV = useNavItems();
  const { rate, streak } = useTodaySummary();
  const collapsed = preferences.sidebarCollapsed ?? false;
  const toggle = () => updatePreferences({ sidebarCollapsed: !collapsed });

  return (
    <aside
      className={cn(
        "group/sidebar hidden shrink-0 flex-col gap-4 overflow-y-auto border-e bg-card p-3 text-card-foreground transition-[width] md:sticky md:top-0 md:flex md:h-dvh",
        collapsed ? "w-[68px] items-center" : "w-64",
      )}
    >
      <div className={cn("flex w-full items-center gap-2", collapsed ? "flex-col" : "px-1")}>
        <Link href="/" className="flex items-center gap-2" aria-label={t.appName}>
          {collapsed ? (
            <DeemaLogo variant="mark" className="h-8" />
          ) : (
            <>
              <DeemaLogo className="h-14" />
              <span className="font-display text-lg font-bold tracking-tight opacity-0">{t.appName}</span>
            </>
          )}
        </Link>
        {/* collapse arrow reveals on hover (always visible on touch / keyboard focus) */}
        <Button
          variant="ghost"
          size="icon"
          onClick={toggle}
          aria-label={collapsed ? t.nav.expand : t.nav.collapse}
          aria-expanded={!collapsed}
          title={collapsed ? t.nav.expand : t.nav.collapse}
          className={cn(
            "transition-opacity focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/sidebar:opacity-100",
            !collapsed && "ms-auto",
          )}
        >
          {collapsed ? (
            <PanelLeftOpen size={18} className="rtl:-scale-x-100" />
          ) : (
            <PanelLeftClose size={18} className="rtl:-scale-x-100" />
          )}
        </Button>
      </div>

      {collapsed ? (
        <Button variant="accent" size="icon" onClick={onAddTask} aria-label={t.common.addTask} title={t.common.addTask}>
          <Plus size={18} />
        </Button>
      ) : (
        <Button variant="accent" onClick={onAddTask} className="w-full">
          <Plus size={16} /> {t.common.addTask}
        </Button>
      )}

      <nav aria-label="Primary" className={cn("flex flex-col gap-1", collapsed && "items-center")}>
        {NAV.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              title={collapsed ? item.label : undefined}
              aria-label={collapsed ? item.label : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                collapsed && "justify-center px-2.5",
                active ? "bg-primary text-primary-foreground" : "hover:bg-secondary",
              )}
            >
              <item.icon size={18} aria-hidden />
              {!collapsed && item.label}
            </Link>
          );
        })}
      </nav>

      {collapsed ? (
        <div className="mt-auto flex flex-col items-center gap-1 rounded-xl bg-secondary p-2" title={`${t.overview.streak}: ${streak.hasRequiredHabits ? num(streak.current) : "—"}`}>
          <Flame size={16} className="text-primary" aria-hidden />
          <span className="text-[11px] font-black tabular-nums">
            {streak.hasRequiredHabits ? num(streak.current) : "–"}
          </span>
        </div>
      ) : (
        <div className="mt-auto flex flex-col gap-2 rounded-xl bg-secondary p-3">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Flame size={14} className="text-primary" aria-hidden />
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
      )}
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
