"use client";

import { useState } from "react";
import { taskSchema, type TaskInput } from "@/domain/schemas";
import type { Task } from "@/domain/types";
import { todayKey } from "@/domain/dates";
import { useApp } from "@/lib/store/app-store";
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
  const [title, setTitle] = useState(editing?.title ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [priority, setPriority] = useState<TaskInput["priority"]>(editing?.priority ?? "medium");
  const [dueDate, setDueDate] = useState(editing?.dueDate ?? "");
  const [dueTime, setDueTime] = useState(editing?.dueTime ?? "");
  const [category, setCategory] = useState(editing?.category ?? "");
  const [error, setError] = useState<string | null>(null);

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
      setError(parsed.error.issues[0]?.message ?? "Please check the form.");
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
    <Dialog open={open} onClose={onClose} title={editing ? "Edit task" : "Add task"}>
      <div className="flex flex-col gap-3">
        <div>
          <Label htmlFor="task-title">Title</Label>
          <Input
            id="task-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Review lesson notes"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="task-priority">Priority</Label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskInput["priority"])}
              className="h-10 w-full rounded-md border border-input bg-transparent px-3 text-sm"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p[0]!.toUpperCase() + p.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="task-category">Category</Label>
            <Input id="task-category" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Optional" />
          </div>
          <div>
            <Label htmlFor="task-date">Due date</Label>
            <Input id="task-date" type="date" value={dueDate} min={todayKey()} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="task-time">Due time</Label>
            <Input id="task-time" type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
          </div>
        </div>
        <div>
          <Label htmlFor="task-desc">Description</Label>
          <Textarea id="task-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What does done look like?" />
        </div>
        <FieldError message={error ?? undefined} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="accent" onClick={submit}>
            {editing ? "Save changes" : "Add task"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
