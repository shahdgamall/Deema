"use client";

import { useState } from "react";
import { learningProjectSchema } from "@/domain/schemas";
import type { LearningProject, LearningStrategy, Weekday } from "@/domain/types";
import { todayKey } from "@/domain/dates";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { firstFormError } from "@/i18n/validation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/empty-state";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

const DAY_VALUES: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

export function ProjectDialog({ open, onClose, editing }: { open: boolean; onClose: () => void; editing?: LearningProject | null }) {
  const { addLearningProject, updateLearningProject } = useApp();
  const { t } = useT();
  const [title, setTitle] = useState(editing?.title ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [category, setCategory] = useState(editing?.category ?? "");
  const [status, setStatus] = useState<string>(editing?.status ?? "active");
  const [days, setDays] = useState<Weekday[]>(editing?.studyDays ?? []);
  const [budget, setBudget] = useState(String(editing?.dailyBudgetMin ?? 60));
  const [target, setTarget] = useState(editing?.targetDate ?? "");
  const [strategy, setStrategy] = useState<LearningStrategy>(editing?.strategy ?? "focus_one");
  const [error, setError] = useState<string | null>(null);

  const toggleDay = (d: Weekday) =>
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));

  const submit = () => {
    const parsed = learningProjectSchema.safeParse({
      title,
      description: description || undefined,
      category: category || undefined,
      status,
      studyDays: days,
      dailyBudgetMin: Number(budget),
      targetDate: target || undefined,
      strategy,
    });
    if (!parsed.success) {
      setError(firstFormError(parsed.error.issues, t, { title: t.learn.titleLabel }));
      return;
    }
    if (editing) updateLearningProject(editing.id, { ...parsed.data, studyDays: [...parsed.data.studyDays] });
    else addLearningProject(parsed.data);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} title={editing ? t.learn.editProject : t.learn.newProject}>
      <div className="flex flex-col gap-3">
        <div>
          <Label htmlFor="lproj-title">{t.learn.titleLabel}</Label>
          <Input id="lproj-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.learn.titlePh} autoFocus />
        </div>
        <div>
          <Label htmlFor="lproj-desc">{t.learn.descLabel}</Label>
          <Textarea id="lproj-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t.learn.descPh} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="lproj-cat">{t.learn.categoryLabel}</Label>
            <Input id="lproj-cat" value={category} onChange={(e) => setCategory(e.target.value)} placeholder={t.learn.categoryPh} />
          </div>
          <div>
            <Label>{t.learn.statusLabel}</Label>
            <Select
              value={status}
              onChange={setStatus}
              label={t.learn.statusLabel}
              options={[
                { value: "not_started", label: t.learn.stNotStarted },
                { value: "active", label: t.learn.stActive },
                { value: "paused", label: t.learn.stPaused },
                { value: "completed", label: t.learn.stCompleted },
                { value: "archived", label: t.learn.stArchived },
              ]}
            />
          </div>
        </div>
        <div>
          <Label>{t.learn.studyDaysLabel} <span className="font-normal">{t.learn.studyDaysHint}</span></Label>
          <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label={t.learn.studyDaysLabel}>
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
            <Label htmlFor="lproj-budget">{t.learn.budgetLabel}</Label>
            <Input id="lproj-budget" type="number" min={5} max={720} value={budget} onChange={(e) => setBudget(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="lproj-target">{t.learn.targetLabel}</Label>
            <Input id="lproj-target" type="date" value={target} min={todayKey()} onChange={(e) => setTarget(e.target.value)} />
          </div>
        </div>
        <div>
          <Label>{t.learn.strategyLabel}</Label>
          <Select
            value={strategy}
            onChange={(v) => setStrategy(v as LearningStrategy)}
            label={t.learn.strategyLabel}
            options={[
              { value: "focus_one", label: t.learn.stratFocusOne },
              { value: "alternate", label: t.learn.stratAlternate },
              { value: "mixed", label: t.learn.stratMixed },
              { value: "deadline", label: t.learn.stratDeadline },
            ]}
          />
        </div>
        <FieldError message={error ?? undefined} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>{t.common.cancel}</Button>
          <Button variant="accent" onClick={submit}>{editing ? t.common.saveChanges : t.learn.createProject}</Button>
        </div>
      </div>
    </Dialog>
  );
}
