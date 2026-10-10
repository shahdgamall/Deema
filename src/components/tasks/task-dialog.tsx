"use client";

import { useState } from "react";
import { taskSchema, type TaskInput } from "@/domain/schemas";
import type { Task } from "@/domain/types";
import { todayKey } from "@/domain/dates";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { firstFormError } from "@/i18n/validation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/empty-state";
import { Input, Label, Textarea } from "@/components/ui/input";

const PRIORITIES = ["low", "medium", "high"] as const;

/**
 * Mounted fresh on every open (parent renders conditionally), so initial
 * useState values act as the form reset — no sync effect needed.
 */
export function TaskDialog({
  open,
  onClose,
  editing,
}: {
  open: boolean;
  onClose: () => void;
  editing?: Task | null;
}) {
  const { addTask, updateTask } = useApp();
  const { t } = useT();
  const [title, setTitle] = useState(editing?.title ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [priority, setPriority] = useState<TaskInput["priority"]>(editing?.priority ?? "medium");
  const [dueDate, setDueDate] = useState(editing?.dueDate ?? "");
  const [dueTime, setDueTime] = useState(editing?.dueTime ?? "");
  const [category, setCategory] = useState(editing?.category ?? "");
  const [error, setError] = useState<string | null>(null);

  const priorityLabels: Record<TaskInput["priority"], string> = {
    low: t.tasks.low,
    medium: t.tasks.medium,
    high: t.tasks.high,
  };

  const submit = () => {
    const parsed = taskSchema.safeParse({
      title,
      description: description || undefined,
      status: editing?.status ?? "todo",
      priority,
      dueDate: dueDate || undefined,
      dueTime: dueTime || undefined,
      category: category || undefined,
      tags: editing?.tags ?? [],
    });
    if (!parsed.success) {
      setError(
        firstFormError(parsed.error.issues, t, {
          title: t.tasks.titleLabel,
          priority: t.tasks.priorityLabel,
          dueDate: t.tasks.dueDateLabel,
          dueTime: t.tasks.dueTimeLabel,
          category: t.tasks.categoryLabel,
        }),
      );
      return;
    }
    if (editing) {
      updateTask(editing.id, {
        title: parsed.data.title,
        description: parsed.data.description,
        priority: parsed.data.priority,
        dueDate: parsed.data.dueDate,
        dueTime: parsed.data.dueTime,
        category: parsed.data.category,
      });
    } else {
      addTask(parsed.data);
    }
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} title={editing ? t.tasks.editDialogTitle : t.tasks.addDialogTitle}>
      <div className="flex flex-col gap-3">
        <div>
          <Label htmlFor="task-title">{t.tasks.titleLabel}</Label>
          <Input
            id="task-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t.tasks.titlePh}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="task-priority">{t.tasks.priorityLabel}</Label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskInput["priority"])}
              className="h-10 w-full rounded-md border border-input bg-transparent px-3 text-sm"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {priorityLabels[p]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="task-category">{t.tasks.categoryLabel}</Label>
            <Input id="task-category" value={category} onChange={(e) => setCategory(e.target.value)} placeholder={t.tasks.categoryPh} />
          </div>
          <div>
            <Label htmlFor="task-date">{t.tasks.dueDateLabel}</Label>
            <Input id="task-date" type="date" value={dueDate} min={todayKey()} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="task-time">{t.tasks.dueTimeLabel}</Label>
            <Input id="task-time" type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
          </div>
        </div>
        <div>
          <Label htmlFor="task-desc">{t.tasks.descLabel}</Label>
          <Textarea id="task-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t.tasks.descPh} />
        </div>
        <FieldError message={error ?? undefined} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button variant="accent" onClick={submit}>
            {editing ? t.common.saveChanges : t.tasks.addDialogTitle}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
