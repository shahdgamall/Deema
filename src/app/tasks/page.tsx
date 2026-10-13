"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Circle, Clock, LayoutGrid, List, NotebookPen, Play, Plus, Search, Trash2, Pencil, Timer as TimerIcon, Crosshair } from "lucide-react";
import { todayKey } from "@/domain/dates";
import { noteSchema } from "@/domain/schemas";
import type { Task, TaskPriority, TaskStatus } from "@/domain/types";
import { useApp } from "@/lib/store/app-store";
import { useQuickAdd } from "@/components/tasks/quick-add";
import { useT } from "@/i18n";
import { firstFormError } from "@/i18n/validation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { EmptyState, FieldError } from "@/components/ui/empty-state";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | TaskStatus;
type PriorityFilter = "all" | TaskPriority;

const PRIORITY_ORDER: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };

export default function TasksPage() {
  const { tasks, preferences, updatePreferences, learningTasks } = useApp();
  const { t, num } = useT();
  const { openAdd } = useQuickAdd();
  const view = preferences.tasksView ?? "board";
  const setView = (v: "list" | "board") => updatePreferences({ tasksView: v });
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [priority, setPriority] = useState<PriorityFilter>("all");
  const [sort, setSort] = useState<"due" | "priority" | "created">("due");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCompleted, setShowCompleted] = useState(true);

  const statusLabels: Record<TaskStatus, string> = {
    todo: t.tasks.todo,
    in_progress: t.tasks.inProgress,
    completed: t.tasks.completed,
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tasks.filter((x) => {
      if (status !== "all" && x.status !== status) return false;
      if (priority !== "all" && x.priority !== priority) return false;
      if (!showCompleted && x.status === "completed") return false;
      if (q && !`${x.title} ${x.description ?? ""} ${x.category ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sort === "priority") return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (sort === "created") return b.createdAt - a.createdAt;
      if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });
  }, [tasks, query, status, priority, sort, showCompleted]);

  const selected = tasks.find((x) => x.id === selectedId) ?? null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-40 flex-1">
          <Search size={15} className="absolute start-2.5 top-1/2 -translate-y-1/2 text-muted-foreground rtl:-scale-x-100" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.tasks.search} className="ps-8" aria-label={t.tasks.searchLabel} />
        </div>
        <Select
          label={t.tasks.filterStatus}
          value={status}
          onChange={(v) => setStatus(v as StatusFilter)}
          className="w-36"
          options={[
            { value: "all", label: t.tasks.allStatuses },
            { value: "todo", label: t.tasks.todo },
            { value: "in_progress", label: t.tasks.inProgress },
            { value: "completed", label: t.tasks.completed },
          ]}
        />
        <Select
          label={t.tasks.filterPriority}
          value={priority}
          onChange={(v) => setPriority(v as PriorityFilter)}
          className="w-32"
          options={[
            { value: "all", label: t.tasks.allPriorities },
            { value: "high", label: t.tasks.high },
            { value: "medium", label: t.tasks.medium },
            { value: "low", label: t.tasks.low },
          ]}
        />
        <Select
          label={t.tasks.sortLabel}
          value={sort}
          onChange={(v) => setSort(v as typeof sort)}
          className="w-40"
          options={[
            { value: "due", label: t.tasks.sortDue },
            { value: "priority", label: t.tasks.sortPriority },
            { value: "created", label: t.tasks.sortCreated },
          ]}
        />
        <div className="flex rounded-md border" role="group" aria-label={t.tasks.sortLabel}>
          <Button variant={view === "list" ? "secondary" : "ghost"} size="icon" onClick={() => setView("list")} aria-label={t.tasks.listView} aria-pressed={view === "list"}>
            <List size={17} />
          </Button>
          <Button variant={view === "board" ? "secondary" : "ghost"} size="icon" onClick={() => setView("board")} aria-label={t.tasks.boardView} aria-pressed={view === "board"}>
            <LayoutGrid size={17} />
          </Button>
        </div>
        <Button variant="accent" onClick={openAdd}>
          <Plus size={16} /> {t.common.newTask}
        </Button>
      </div>

      <label className="flex w-fit items-center gap-2 text-xs text-muted-foreground">
        <input type="checkbox" checked={showCompleted} onChange={(e) => setShowCompleted(e.target.checked)} className="h-4 w-4 accent-primary" />
        {t.tasks.showCompleted}
      </label>

      {filtered.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={tasks.length === 0 ? t.tasks.noTasksYet : t.tasks.noTasksMatch}
          message={tasks.length === 0 ? t.tasks.createFirst : t.tasks.clearFilters}
          action={<Button variant="accent" size="sm" onClick={openAdd}><Plus size={14} /> {t.common.addTask}</Button>}
        />
      ) : view === "list" ? (
        <div className="flex flex-col gap-2">
          {filtered.map((x) => (
            <TaskListRow key={x.id} task={x} statusLabel={statusLabels[x.status]} onOpen={() => setSelectedId(x.id)} />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          {(["todo", "in_progress", "completed"] as TaskStatus[]).map((s) => (
            <div key={s} className="flex flex-col gap-2 rounded-xl bg-secondary/50 p-2">
              <p className="px-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                {statusLabels[s]} · {num(filtered.filter((x) => x.status === s).length)}
              </p>
              {filtered.filter((x) => x.status === s).map((x) => (
                <button key={x.id} onClick={() => setSelectedId(x.id)} className="rounded-lg border bg-card p-3 text-start text-sm hover:shadow-sm">
                  <span dir="auto" className="font-semibold">{x.title}</span>
                  <span className="mt-1.5 flex flex-wrap gap-1.5">
                    <PriorityBadge priority={x.priority} />
                    {x.dueDate && <Badge tone="outline">{x.dueDate}</Badge>}
                    {learningTasks.some((lt) => lt.taskId === x.id) && <Badge tone="primary">{t.learn.title}</Badge>}
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      {selected && (
        <TaskDetails task={selected} onClose={() => setSelectedId(null)} />
      )}
    </div>
  );
}

function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const { t } = useT();
  const label = priority === "high" ? t.tasks.high : priority === "medium" ? t.tasks.medium : t.tasks.low;
  return <Badge tone={priority === "high" ? "warn" : priority === "medium" ? "default" : "muted"}>{label}</Badge>;
}

function TaskListRow({ task, statusLabel, onOpen }: { task: Task; statusLabel: string; onOpen: () => void }) {
  const { toggleTaskComplete, createTimer, startTimer } = useApp();
  const { t } = useT();
  const router = useRouter();
  const { notes, learningTasks } = useApp();
  const hasNotes = notes.some((n) => n.taskId === task.id);
  const isLearning = learningTasks.some((lt) => lt.taskId === task.id);
  const done = task.status === "completed";
  const overdue = !done && task.dueDate && task.dueDate < todayKey();
  return (
    <div className={cn("flex items-center gap-2 rounded-lg border bg-card px-3 py-2.5", done && "opacity-60")}>
      <button
        onClick={() => toggleTaskComplete(task.id)}
        aria-label={done ? `${t.tasks.reopenTitle} ${task.title}` : `${t.tasks.completeTitle} ${task.title}`}
        className="shrink-0"
      >
        {done ? <CheckCircle2 size={20} className="text-primary" /> : <Circle size={20} className="text-muted-foreground" />}
      </button>
      <button onClick={onOpen} className="min-w-0 flex-1 text-start">
        <span dir="auto" className={cn("block truncate text-sm font-semibold", done && "line-through")}>{task.title}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          {task.dueDate && (
            <span className={cn("inline-flex items-center gap-0.5", overdue && "font-bold text-destructive")}>
              <Clock size={11} /> {task.dueDate}{task.dueTime ? ` ${task.dueTime}` : ""}
            </span>
          )}
          {task.category && <span>· {task.category}</span>}
          <span className="sr-only">{statusLabel}</span>
          {hasNotes && <NotebookPen size={12} aria-label={t.tasks.hasNotes} />}
          {isLearning && <Badge tone="primary">{t.learn.title}</Badge>}
        </span>
      </button>
      <PriorityBadge priority={task.priority} />
      <button
        onClick={() => {
          const lt = learningTasks.find((x) => x.taskId === task.id);
          const tm = createTimer({ taskId: task.id, mode: "focus", learningTaskId: lt?.id, projectId: lt?.projectId, resourceId: lt?.resourceId });
          startTimer(tm.id);
          router.push(`/focus/session/${tm.id}`);
        }}
        aria-label={`${t.tasks.startFocusFor} ${task.title}`}
        className="shrink-0 rounded-md p-1.5 hover:bg-secondary"
      >
        <Play size={15} className="text-primary" />
      </button>
    </div>
  );
}

function TaskDetails({ task, onClose }: { task: Task; onClose: () => void }) {
  const { updateTask, deleteTask, toggleTaskComplete, notes, addNote, updateNote, deleteNote, sessions, createTimer, startTimer, learningTasks, learningProjects } = useApp();
  const { t, num } = useT();
  const router = useRouter();
  const { openEdit } = useQuickAdd();
  const [noteText, setNoteText] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const statusLabel = task.status === "todo" ? t.tasks.todo : task.status === "in_progress" ? t.tasks.inProgress : t.tasks.completed;
  const taskNotes = notes.filter((n) => n.taskId === task.id).sort((a, b) => b.createdAt - a.createdAt);
  const taskSessions = sessions.filter((s) => s.taskId === task.id).sort((a, b) => b.startedAt - a.startedAt);
  const learning = learningTasks.find((x) => x.taskId === task.id);
  const learningProject = learning ? learningProjects.find((p) => p.id === learning.projectId) : undefined;

  const startFocusWithLearning = () => {
    const tm = createTimer({ taskId: task.id, mode: "focus", learningTaskId: learning?.id, projectId: learning?.projectId, resourceId: learning?.resourceId });
    startTimer(tm.id);
    onClose();
    router.push(`/focus/session/${tm.id}`);
  };

  const saveNote = () => {
    const parsed = noteSchema.safeParse({ content: noteText });
    if (!parsed.success) {
      setNoteError(firstFormError(parsed.error.issues, t, { content: t.tasks.newNoteLabel }));
      return;
    }
    addNote(
      task.id,
      parsed.data.content,
      learning ? { projectId: learning.projectId, resourceId: learning.resourceId } : undefined,
    );
    setNoteText("");
    setNoteError(null);
  };

  const saveEdit = (id: string) => {
    const parsed = noteSchema.safeParse({ content: editingContent });
    if (!parsed.success) return;
    updateNote(id, parsed.data.content);
    setEditingNoteId(null);
  };

  return (
    <Dialog open onClose={onClose} title={task.title} wide>
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge tone={task.status === "completed" ? "success" : task.status === "in_progress" ? "accent" : "default"}>{statusLabel}</Badge>
        <PriorityBadge priority={task.priority} />
        {task.dueDate && <Badge tone="outline">{task.dueDate}{task.dueTime ? ` · ${task.dueTime}` : ""}</Badge>}
        {task.category && <Badge tone="outline">{task.category}</Badge>}
        {learningProject && (
          <Link href={`/learn/${learningProject.id}`} onClick={onClose} className="no-underline">
            <Badge tone="primary"><span dir="auto">{learningProject.title}</span>{learning?.plannedRange ? ` · ${learning.plannedRange}` : ""}</Badge>
          </Link>
        )}
      </div>
      {task.description && <p dir="auto" className="mt-2 whitespace-pre-wrap text-sm">{task.description}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <button
          onClick={() => toggleTaskComplete(task.id)}
          aria-label={task.status === "completed" ? t.tasks.reopenTitle : t.tasks.completeTitle}
          title={task.status === "completed" ? t.tasks.reopenTitle : t.tasks.completeTitle}
          className="rounded-full border border-input p-2.5 hover:bg-secondary"
        >
          <CheckCircle2 size={16} className={task.status === "completed" ? "text-primary" : ""} />
        </button>
        <button
          onClick={() => {
            if (task.status === "in_progress") {
              updateTask(task.id, { status: "todo" });
            } else {
              // Sending to execution starts real work: mark in-progress,
              // spin up a focus timer, and land on its session running.
              updateTask(task.id, { status: "in_progress" });
              const tm = createTimer({ taskId: task.id, mode: "focus", learningTaskId: learning?.id, projectId: learning?.projectId, resourceId: learning?.resourceId });
              startTimer(tm.id);
              onClose();
              router.push(`/focus/session/${tm.id}`);
            }
          }}
          aria-label={task.status === "in_progress" ? t.tasks.moveToTodo : t.tasks.startProgress}
          title={task.status === "in_progress" ? t.tasks.moveToTodo : t.tasks.startProgress}
          className="rounded-full border border-input p-2.5 hover:bg-secondary"
        >
          <TimerIcon size={16} />
        </button>
        <button
          onClick={() => { openEdit(task); onClose(); }}
          aria-label={`${t.common.edit}`}
          title={t.common.edit}
          className="rounded-full border border-input p-2.5 hover:bg-secondary"
        >
          <Pencil size={16} />
        </button>
        <button
          onClick={startFocusWithLearning}
          aria-label={t.tasks.focusBtn}
          title={t.tasks.focusBtn}
          className="rounded-full border border-input p-2.5 hover:bg-secondary"
        >
          <Crosshair size={16} />
        </button>
        <button
          onClick={() => setConfirmDelete(true)}
          aria-label={t.common.delete}
          title={t.common.delete}
          className="rounded-full border border-input p-2.5 text-destructive hover:bg-secondary"
        >
          <Trash2 size={16} />
        </button>
      </div>

      <h3 className="font-display mt-5 text-base font-bold">{t.tasks.notesCount} ({num(taskNotes.length)})</h3>
      <div className="mt-2 flex gap-2">
        <Textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder={t.tasks.newNotePh} aria-label={t.tasks.newNoteLabel} />
      </div>
      <FieldError message={noteError ?? undefined} />
      <div className="mt-2 flex justify-end">
        <Button size="sm" onClick={saveNote} disabled={!noteText.trim()}>
          {t.tasks.addNote}
        </Button>
      </div>
      <div className="mt-2 flex flex-col gap-2">
        {taskNotes.length === 0 && <p className="text-xs text-muted-foreground">{t.tasks.noNotes}</p>}
        {taskNotes.map((n) => (
          <Card key={n.id}>
            <CardContent className="pt-3">
              {editingNoteId === n.id ? (
                <div className="flex flex-col gap-2">
                  <Textarea value={editingContent} onChange={(e) => setEditingContent(e.target.value)} aria-label={t.tasks.editNote} />
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" onClick={() => setEditingNoteId(null)}>{t.common.cancel}</Button>
                    <Button size="sm" onClick={() => saveEdit(n.id)}>{t.common.save}</Button>
                  </div>
                </div>
              ) : (
                <>
                  <p dir="auto" className="whitespace-pre-wrap text-sm">{n.content}</p>
                  <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span>{new Date(n.updatedAt).toLocaleString()}</span>
                    <button className="font-medium text-primary hover:underline" onClick={() => { setEditingNoteId(n.id); setEditingContent(n.content); }}>
                      {t.common.edit}
                    </button>
                    <button className="font-medium text-destructive hover:underline" onClick={() => deleteNote(n.id)}>
                      {t.common.delete}
                    </button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {taskSessions.length > 0 && (
        <>
          <h3 className="font-display mt-5 text-base font-bold">{t.tasks.focusSessions} ({num(taskSessions.length)})</h3>
          <ul className="mt-2 flex flex-col gap-1 text-xs text-muted-foreground">
            {taskSessions.slice(0, 6).map((s) => (
              <li key={s.id}>
                {new Date(s.startedAt).toLocaleDateString()} · {num(Math.round(s.elapsedSec / 60))} {t.tasks.min} · {s.status === "completed" ? t.tasks.completed : t.tasks.sessionPartial}
              </li>
            ))}
          </ul>
        </>
      )}

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={t.tasks.deleteTitle}
        message={`“${task.title}” ${t.tasks.deleteMsg}`}
        onConfirm={() => { deleteTask(task.id); onClose(); }}
      />
    </Dialog>
  );
}
