"use client";

import { useState } from "react";
import { habitSchema, type HabitInput } from "@/domain/schemas";
import type { Habit, Weekday } from "@/domain/types";
import { todayKey } from "@/domain/dates";
import { useApp } from "@/lib/store/app-store";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/empty-state";
import { Input, Label, Textarea } from "@/components/ui/input";

const DAYS: { v: Weekday; label: string }[] = [
  { v: 0, label: "Sun" },
  { v: 1, label: "Mon" },
  { v: 2, label: "Tue" },
  { v: 3, label: "Wed" },
  { v: 4, label: "Thu" },
  { v: 5, label: "Fri" },
  { v: 6, label: "Sat" },
];

/**
 * Mounted fresh on every open (parent renders conditionally), so initial
 * useState values act as the form reset — no sync effect needed.
 */
export function HabitDialog({
  open,
  onClose,
  editing,
}: {
  open: boolean;
  onClose: () => void;
  editing?: Habit | null;
}) {
  const { addHabit, updateHabit } = useApp();
  const [name, setName] = useState(editing?.name ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [icon, setIcon] = useState(editing?.icon ?? "");
  const [category, setCategory] = useState(editing?.category ?? "");
  const [days, setDays] = useState<Weekday[]>(editing?.activeDays ?? []);
  const [startDate, setStartDate] = useState(editing?.startDate ?? todayKey());
  const [endDate, setEndDate] = useState(editing?.endDate ?? "");
  const [required, setRequired] = useState(editing?.requiredForStreak ?? true);
  const [error, setError] = useState<string | null>(null);

  const toggleDay = (d: Weekday) =>
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));

  const submit = () => {
    const parsed = habitSchema.safeParse({
      name,
      description: description || undefined,
      icon: icon || undefined,
      category: category || undefined,
      activeDays: days,
      startDate,
      endDate: endDate || undefined,
      requiredForStreak: required,
    } satisfies HabitInput);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check the form.");
      return;
    }
    if (editing) {
      updateHabit(editing.id, {
        name: parsed.data.name,
        description: parsed.data.description,
        icon: parsed.data.icon,
        category: parsed.data.category,
        activeDays: [...parsed.data.activeDays],
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        requiredForStreak: parsed.data.requiredForStreak,
      });
    } else {
      addHabit(parsed.data);
    }
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} title={editing ? "Edit habit" : "New habit"}>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-[1fr_80px] gap-2">
          <div>
            <Label htmlFor="habit-name">Name</Label>
            <Input id="habit-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Read 20 pages" autoFocus />
          </div>
          <div>
            <Label htmlFor="habit-icon">Icon</Label>
            <Input id="habit-icon" value={icon} onChange={(e) => setIcon(e.target.value)} placeholder="📖" maxLength={12} />
          </div>
        </div>
        <div>
          <Label htmlFor="habit-desc">Description</Label>
          <Textarea id="habit-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional — what counts as done?" />
        </div>
        <div>
          <Label>Active days <span className="font-normal">(none selected = every day)</span></Label>
          <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label="Active days">
            {DAYS.map((d) => {
              const on = days.includes(d.v);
              return (
                <button
                  key={d.v}
                  onClick={() => toggleDay(d.v)}
                  aria-pressed={on}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${on ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:opacity-80"}`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="habit-start">Start date</Label>
            <Input id="habit-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="habit-end">End date (optional)</Label>
            <Input id="habit-end" type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>
        <div>
          <Label htmlFor="habit-cat">Category</Label>
          <Input id="habit-cat" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Learning" />
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#2c5745]" />
          <span>
            Required for main streak
            <span className="block text-xs text-muted-foreground">Only required habits affect the streak and heatmap.</span>
          </span>
        </label>
        <FieldError message={error ?? undefined} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant="accent" onClick={submit}>{editing ? "Save changes" : "Create habit"}</Button>
        </div>
      </div>
    </Dialog>
  );
}
