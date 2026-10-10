"use client";

import { useState } from "react";
import { Archive, Flame, Pencil, Plus, Repeat2, Trash2 } from "lucide-react";
import { todayKey } from "@/domain/dates";
import { habitsForDate } from "@/domain/habits";
import { calculateStreak } from "@/domain/streak";
import { useApp } from "@/lib/store/app-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { HabitDialog } from "@/components/habits/habit-dialog";
import { Heatmap } from "@/components/habits/heatmap";
import type { Habit } from "@/domain/types";

export default function HabitsPage() {
  const { habits, completions, toggleHabitDate, archiveHabit, deleteHabit, updateHabit } = useApp();
  const today = todayKey();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [deleting, setDeleting] = useState<Habit | null>(null);

  const rows = habitsForDate(habits, completions, today);
  const done = rows.filter((r) => r.state === "completed").length;
  const streak = calculateStreak(habits, completions, today);
  const active = habits.filter((h) => h.status === "active");
  const archived = habits.filter((h) => h.status === "archived");

  return (
    <div className="flex flex-col gap-4">
      {/* Streak banner */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-4 pt-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/15">
            <Flame size={24} className="text-accent" aria-hidden />
          </span>
          {!streak.hasRequiredHabits ? (
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">No streak yet</p>
              <p className="text-xs text-muted-foreground">Create a habit and mark it “required for streak” to begin. Optional habits never affect the streak.</p>
            </div>
          ) : (
            <div className="flex flex-1 flex-wrap items-center gap-5">
              <div>
                <p className="text-2xl font-bold leading-none">{streak.current}</p>
                <p className="text-[11px] text-muted-foreground">current streak</p>
              </div>
              <div>
                <p className="text-2xl font-bold leading-none">{streak.best}</p>
                <p className="text-[11px] text-muted-foreground">best streak</p>
              </div>
              <Badge tone={streak.todayVerdict === "success" ? "success" : "muted"}>
                {streak.todayVerdict === "success" ? "Today complete" : streak.todayVerdict === "pending" ? "Today in progress" : streak.todayVerdict === "failed" ? "Today missed" : "No habits today"}
              </Badge>
            </div>
          )}
          <Button variant="accent" onClick={() => { setEditing(null); setDialogOpen(true); }}>
            <Plus size={16} /> New habit
          </Button>
        </CardContent>
      </Card>

      {/* Today */}
      <Card>
        <CardHeader>
          <CardTitle>Today — {done} of {rows.length} done</CardTitle>
          {rows.length > 0 && <Progress value={rows.length ? done / rows.length : 0} />}
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {rows.length === 0 && (
            <p className="text-xs text-muted-foreground">Nothing scheduled today. Habits follow their own weekday schedule — check the list below.</p>
          )}
          {rows.map(({ habit, state }) => (
            <label key={habit.id} className="flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm hover:bg-secondary">
              <input
                type="checkbox"
                checked={state === "completed"}
                onChange={() => toggleHabitDate(habit.id, today)}
                className="h-5 w-5 accent-[#2c5745]"
                aria-label={`Mark ${habit.name} ${state === "completed" ? "not done" : "done"}`}
              />
              <span className="min-w-0 flex-1">
                <span className={`font-medium ${state === "completed" ? "line-through opacity-60" : ""}`}>
                  {habit.icon ? `${habit.icon} ` : ""}{habit.name}
                </span>
                {habit.description && <span className="block truncate text-xs text-muted-foreground">{habit.description}</span>}
              </span>
              {!habit.requiredForStreak && <Badge tone="muted">optional</Badge>}
            </label>
          ))}
        </CardContent>
      </Card>

      {/* Heatmap */}
      <Card>
        <CardHeader>
          <CardTitle>Consistency heatmap</CardTitle>
        </CardHeader>
        <CardContent>
          {active.filter((h) => h.requiredForStreak).length === 0 ? (
            <p className="text-xs text-muted-foreground">The heatmap lights up once you have a required habit with some history.</p>
          ) : (
            <Heatmap habits={habits} completions={completions} />
          )}
        </CardContent>
      </Card>

      {/* All habits */}
      <Card>
        <CardHeader>
          <CardTitle>All habits ({active.length})</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {active.length === 0 && (
            <EmptyState
              icon={Repeat2}
              title="No habits yet"
              message="Habits are recurring commitments — reading, exercise, review. Create your first one."
              action={<Button size="sm" variant="accent" onClick={() => { setEditing(null); setDialogOpen(true); }}><Plus size={14} /> New habit</Button>}
            />
          )}
          {active.map((h) => (
            <div key={h.id} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <span className="font-medium">{h.icon ? `${h.icon} ` : ""}{h.name}</span>
                <span className="block text-[11px] text-muted-foreground">
                  {h.activeDays.length === 0 ? "Every day" : `${h.activeDays.length} days/week`} · from {h.startDate}
                  {h.endDate ? ` to ${h.endDate}` : ""} · {h.requiredForStreak ? "required" : "optional"}
                </span>
              </span>
              <Button variant="ghost" size="icon" onClick={() => { setEditing(h); setDialogOpen(true); }} aria-label={`Edit ${h.name}`}>
                <Pencil size={15} />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => archiveHabit(h.id)} aria-label={`Archive ${h.name}`}>
                <Archive size={15} />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => setDeleting(h)} aria-label={`Delete ${h.name}`}>
                <Trash2 size={15} />
              </Button>
            </div>
          ))}
          {archived.length > 0 && (
            <details className="mt-1 text-sm">
              <summary className="cursor-pointer text-xs font-medium text-muted-foreground">Archived ({archived.length}) — history kept, no future occurrences</summary>
              <div className="mt-2 flex flex-col gap-2">
                {archived.map((h) => (
                  <div key={h.id} className="flex items-center gap-2 rounded-lg border px-3 py-2 opacity-60">
                    <span className="flex-1 font-medium">{h.name}</span>
                    <Button variant="ghost" size="sm" onClick={() => updateHabit(h.id, { status: "active" })}>Restore</Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleting(h)} aria-label={`Delete ${h.name}`}>
                      <Trash2 size={15} />
                    </Button>
                  </div>
                ))}
              </div>
            </details>
          )}
        </CardContent>
      </Card>

      {dialogOpen && <HabitDialog open onClose={() => setDialogOpen(false)} editing={editing} />}
      <ConfirmDialog
        open={deleting != null}
        onClose={() => setDeleting(null)}
        title="Delete habit?"
        message={deleting ? `“${deleting.name}” and its completion history will be permanently removed. Archiving keeps history instead.` : ""}
        onConfirm={() => deleting && deleteHabit(deleting.id)}
      />
    </div>
  );
}
