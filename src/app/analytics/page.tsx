"use client";

import { useMemo, useState } from "react";
import { addDays, addMonths, endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from "date-fns";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { aggregateRange, totalsOf } from "@/domain/analytics";
import { formatDuration } from "@/domain/timers";
import { useApp } from "@/lib/store/app-store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Label } from "@/components/ui/input";

type Preset = "week" | "prevWeek" | "month" | "prevMonth" | "custom";

function toKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function AnalyticsPage() {
  const { sessions, tasks, habits, completions } = useApp();
  const [preset, setPreset] = useState<Preset>("week");
  const [customStart, setCustomStart] = useState(toKey(addDays(new Date(), -13)));
  const [customEnd, setCustomEnd] = useState(toKey(new Date()));

  const { start, end, prevStart, prevEnd } = useMemo(() => {
    const now = new Date();
    if (preset === "prevWeek") {
      const s = startOfWeek(addDays(now, -7), { weekStartsOn: 1 });
      const e = endOfWeek(addDays(now, -7), { weekStartsOn: 1 });
      return { start: toKey(s), end: toKey(e), prevStart: toKey(addDays(s, -7)), prevEnd: toKey(addDays(e, -7)) };
    }
    if (preset === "month") {
      const s = startOfMonth(now);
      const e = endOfMonth(now);
      const ps = startOfMonth(addMonths(now, -1));
      return { start: toKey(s), end: toKey(e), prevStart: toKey(ps), prevEnd: toKey(endOfMonth(ps)) };
    }
    if (preset === "prevMonth") {
      const ref = addMonths(now, -1);
      const s = startOfMonth(ref);
      const e = endOfMonth(ref);
      const ps = startOfMonth(addMonths(now, -2));
      return { start: toKey(s), end: toKey(e), prevStart: toKey(ps), prevEnd: toKey(endOfMonth(ps)) };
    }
    if (preset === "custom") {
      const days = Math.max(0, Math.round((new Date(customEnd).getTime() - new Date(customStart).getTime()) / 86400000));
      const ps = toKey(addDays(new Date(customStart), -(days + 1)));
      const pe = toKey(addDays(new Date(customStart), -1));
      return { start: customStart, end: customEnd, prevStart: ps, prevEnd: pe };
    }
    const s = startOfWeek(now, { weekStartsOn: 1 });
    const e = endOfWeek(now, { weekStartsOn: 1 });
    return { start: toKey(s), end: toKey(e), prevStart: toKey(addDays(s, -7)), prevEnd: toKey(addDays(e, -7)) };
  }, [preset, customStart, customEnd]);

  const days = useMemo(
    () => aggregateRange(start, end, sessions, tasks, habits, completions),
    [start, end, sessions, tasks, habits, completions],
  );
  const prevDays = useMemo(
    () => aggregateRange(prevStart, prevEnd, sessions, tasks, habits, completions),
    [prevStart, prevEnd, sessions, tasks, habits, completions],
  );
  const totals = useMemo(() => totalsOf(days), [days]);
  const prevTotals = useMemo(() => totalsOf(prevDays), [prevDays]);

  const chartData = days.map((d) => ({
    day: format(new Date(`${d.date}T12:00:00`), days.length > 14 ? "MMM d" : "EEE"),
    focusMin: Math.round(d.uniqueFocusSec / 60),
    habitPct: d.habitRate == null ? 0 : Math.round(d.habitRate * 100),
    tasks: d.tasksCompleted,
  }));

  const isEmpty = days.every((d) => d.sessions === 0 && d.tasksCompleted === 0 && d.habitsTotal === 0);
  const delta = (cur: number, prev: number) => cur - prev;

  return (
    <div className="flex flex-col gap-4">
      {/* Range selector */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1" role="group" aria-label="Date range">
          {([["week", "This week"], ["prevWeek", "Last week"], ["month", "This month"], ["prevMonth", "Last month"], ["custom", "Custom"]] as [Preset, string][]).map(([v, label]) => (
            <button
              key={v}
              onClick={() => setPreset(v)}
              aria-pressed={preset === v}
              className={`rounded-full px-3 py-1.5 text-xs font-medium ${preset === v ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {preset === "custom" && (
          <div className="flex items-center gap-2 text-xs">
            <Label htmlFor="an-start">From</Label>
            <input id="an-start" type="date" value={customStart} max={customEnd} onChange={(e) => setCustomStart(e.target.value)} className="h-9 rounded-md border border-input bg-transparent px-2" />
            <Label htmlFor="an-end">To</Label>
            <input id="an-end" type="date" value={customEnd} min={customStart} onChange={(e) => setCustomEnd(e.target.value)} className="h-9 rounded-md border border-input bg-transparent px-2" />
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {start} → {end} · compared with {prevStart} → {prevEnd} · local calendar dates
      </p>

      {isEmpty ? (
        <EmptyState
          title="No data for this period"
          message="Focus sessions, completed tasks and scheduled habits will appear here once you start using DailyOS."
        />
      ) : (
        <>
          {/* KPI cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Focus time" value={formatDuration(totals.uniqueFocusSec)} delta={delta(totals.uniqueFocusSec, prevTotals.uniqueFocusSec)} format={(v) => `${v >= 0 ? "+" : ""}${formatDuration(Math.abs(v))}`} />
            <Kpi label="Focus sessions" value={String(totals.completedSessions)} delta={delta(totals.completedSessions, prevTotals.completedSessions)} format={(v) => `${v >= 0 ? "+" : ""}${v}`} />
            <Kpi label="Tasks done" value={String(totals.tasksCompleted)} delta={delta(totals.tasksCompleted, prevTotals.tasksCompleted)} format={(v) => `${v >= 0 ? "+" : ""}${v}`} />
            <Kpi label="Avg habit rate" value={totals.avgHabitRate == null ? "—" : `${Math.round(totals.avgHabitRate * 100)}%`} delta={totals.avgHabitRate == null || prevTotals.avgHabitRate == null ? 0 : Math.round((totals.avgHabitRate - prevTotals.avgHabitRate) * 100)} format={(v) => `${v >= 0 ? "+" : ""}${v} pts`} />
          </div>
          <p className="text-[11px] text-muted-foreground">
            Avg daily focus {formatDuration(totals.avgDailyFocusSec)} · {totals.activeDays} active days · totals use unique clock time (overlapping timers de-duplicated); recorded timer time {formatDuration(totals.focusSec)}.
          </p>

          {/* Charts */}
          <Card>
            <CardHeader><CardTitle>Focus minutes by day (unique clock time)</CardTitle></CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: -12 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.4} />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="focusMin" name="Focus min" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Habit completion % by day</CardTitle></CardHeader>
              <CardContent className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: -12 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.4} />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="habitPct" name="Habit %" fill="var(--accent)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Tasks completed by day</CardTitle></CardHeader>
              <CardContent className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: -12 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.4} />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="tasks" name="Tasks" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function Kpi({ label, value, delta, format }: { label: string; value: string; delta: number; format: (v: number) => string }) {
  return (
    <Card>
      <CardContent className="pt-4">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-2xl font-bold tabular-nums">{value}</p>
        <p className={`text-[11px] tabular-nums ${delta > 0 ? "text-primary" : delta < 0 ? "text-destructive" : "text-muted-foreground"}`}>
          {format(delta)} vs previous
        </p>
      </CardContent>
    </Card>
  );
}
