"use client";

import { useState } from "react";
import { habitSchema, type HabitInput } from "@/domain/schemas";
import type { Habit, Weekday } from "@/domain/types";
import { todayKey } from "@/domain/dates";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { firstFormError } from "@/i18n/validation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/empty-state";
import { Input, Label, Textarea } from "@/components/ui/input";

const DAY_VALUES: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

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
  const { t } = useT();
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
      setError(
        firstFormError(parsed.error.issues, t, {
          name: t.habits.nameLabel,
          startDate: t.habits.startLabel,
          endDate: t.habits.endLabel,
        }),
      );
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
    <Dialog open={open} onClose={onClose} title={editing ? t.habits.editDialog : t.habits.newDialog}>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-[1fr_80px] gap-2">
          <div>
            <Label htmlFor="habit-name">{t.habits.nameLabel}</Label>
            <Input id="habit-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t.habits.namePh} autoFocus />
          </div>
          <div>
            <Label htmlFor="habit-icon">{t.habits.iconLabel}</Label>
            <Input id="habit-icon" value={icon} onChange={(e) => setIcon(e.target.value)} placeholder="📖" maxLength={12} />
          </div>
        </div>
        <div>
          <Label htmlFor="habit-desc">{t.tasks.descLabel}</Label>
          <Textarea id="habit-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t.habits.descPhHabit} />
        </div>
        <div>
          <Label>{t.habits.activeDays} <span className="font-normal">{t.habits.activeDaysHint}</span></Label>
          <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label={t.habits.activeDays}>
            {DAY_VALUES.map((v) => {
              const on = days.includes(v);
              return (
                <button
                  key={v}
                  onClick={() => toggleDay(v)}
                  aria-pressed={on}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${on ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:opacity-80"}`}
                >
                  {t.habits.weekdaysShort[v]}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="habit-start">{t.habits.startLabel}</Label>
            <Input id="habit-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="habit-end">{t.habits.endLabel}</Label>
            <Input id="habit-end" type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>
        <div>
          <Label htmlFor="habit-cat">{t.habits.categoryName}</Label>
          <Input id="habit-cat" value={category} onChange={(e) => setCategory(e.target.value)} placeholder={t.habits.categoryPhHabit} />
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} className="mt-0.5 h-4 w-4 accent-primary" />
          <span>
            {t.habits.requiredLabel}
            <span className="block text-xs text-muted-foreground">{t.habits.requiredHint}</span>
          </span>
        </label>
        <FieldError message={error ?? undefined} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>{t.common.cancel}</Button>
          <Button variant="accent" onClick={submit}>{editing ? t.common.saveChanges : t.habits.createHabit}</Button>
        </div>
      </div>
    </Dialog>
  );
}
