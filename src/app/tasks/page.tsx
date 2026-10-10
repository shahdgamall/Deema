"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Circle, Clock, LayoutGrid, List, NotebookPen, Play, Plus, Search, Trash2 } from "lucide-react";
import { todayKey } from "@/domain/dates";
import { noteSchema } from "@/domain/schemas";
import type { Task, TaskPriority, TaskStatus } from "@/domain/types";
import { useApp } from "@/lib/store/app-store";
import { useQuickAdd } from "@/components/tasks/quick-add";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { EmptyState, FieldError } from "@/components/ui/empty-state";
import { Input, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type View = "list" | "board";
type StatusFilter = "all" | TaskStatus;
type PriorityFilter = "all" | TaskPriority;

const PRIORITY_ORDER: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };

export default function TasksPage() {
  const { tasks } = useApp();
  const { openAdd } = useQuickAdd();
  const [view, setView] = useState<View>("list");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [priority, setPriority] = useState<PriorityFilter>("all");
  const [sort, setSort] = useState<"due" | "priority" | "created">("due");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCompleted, setShowCompleted] = useState(true);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tasks.filter((t) => {
      if (status !== "all" && t.status !== status) return false;
      if (priority !== "all" && t.priority !== priority) return false;
      if (!showCompleted && t.status === "completed") return false;
      if (q && !`${t.title} ${t.description ?? ""} ${t.category ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sort === "priority") return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (sort === "created") return b.createdAt - a.createdAt;
      // due: dated first (earliest), undated last
      if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });
  }, [tasks, query, status, priority, sort, showCompleted]);

  const selected = tasks.find((t) => t.id === selectedId) ?? null;

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-40 flex-1">
          <Search size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tasks…" className="pl-8" aria-label="Search tasks" />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)} className="h-10 rounded-md border border-input bg-transparent px-2 text-sm" aria-label="Filter by status">
          <option value="all">All statuses</option>
          <option value="todo">To do</option>
          <option value="in_progress">In progress</option>
          <option value="completed">Completed</option>
        </select>
        <select value={priority} onChange={(e) => setPriority(e.target.value as PriorityFilter)} className="h-10 rounded-md border border-input bg-transparent px-2 text-sm" aria-label="Filter by priority">
          <option value="all">All priorities</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-10 rounded-md border border-input bg-transparent px-2 text-sm" aria-label="Sort tasks">
          <option value="due">Sort: due date</option>
          <option value="priority">Sort: priority</option>
          <option value="created">Sort: newest</option>
        </select>
        <div className="flex rounded-md border" role="group" aria-label="View">
          <Button variant={view === "list" ? "secondary" : "ghost"} size="icon" onClick={() => setView("list")} aria-label="List view" aria-pressed={view === "list"}>
            <List size={17} />
          </Button>
          <Button variant={view === "board" ? "secondary" : "ghost"} size="icon" onClick={() => setView("board")} aria-label="Board view" aria-pressed={view === "board"}>
            <LayoutGrid size={17} />
          </Button>
        </div>
        <Button variant="accent" onClick={openAdd}>
          <Plus size={16} /> New task
        </Button>
      </div>

      <label className="flex w-fit items-center gap-2 text-xs text-muted-foreground">
        <input type="checkbox" checked={showCompleted} onChange={(e) => setShowCompleted(e.target.checked)} className="h-4 w-4 accent-[#2c5745]" />
        Show completed
      </label>

      {filtered.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={tasks.length === 0 ? "No tasks yet" : "No tasks match"}
          message={tasks.length === 0 ? "Create your first task to get going. Keep it small and concrete." : "Try clearing the search or changing the filters."}
          action={<Button variant="accent" size="sm" onClick={openAdd}><Plus size={14} /> Add task</Button>}
        />
      ) : view === "list" ? (
        <div className="flex flex-col gap-2">
          {filtered.map((t) => (
            <TaskListRow key={t.id} task={t} onOpen={() => setSelectedId(t.id)} />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          {(["todo", "in_progress", "completed"] as TaskStatus[]).map((s) => (
            <div key={s} className="flex flex-col gap-2 rounded-xl bg-secondary/50 p-2">
              <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {s === "todo" ? "To do" : s === "in_progress" ? "In progress" : "Completed"} · {filtered.filter((t) => t.status === s).length}
              </p>
              {filtered.filter((t) => t.status === s).map((t) => (
                <button key={t.id} onClick={() => setSelectedId(t.id)} className="rounded-lg border bg-card p-3 text-left text-sm hover:shadow-sm">
                  <span className="font-medium">{t.title}</span>
                  <span className="mt-1.5 flex gap-1.5">
                    <Badge tone={t.priority === "high" ? "warn" : t.priority === "medium" ? "default" : "muted"}>{t.priority}</Badge>
                    {t.dueDate && <Badge tone="outline">{t.dueDate}</Badge>}
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      {selected && (
        <TaskDetails
          task={selected}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}

function TaskListRow({ task, onOpen }: { task: Task; onOpen: () => void }) {
  const { toggleTaskComplete, createTimer, startTimer } = useApp();
  const { notes } = useApp();
  const hasNotes = notes.some((n) => n.taskId === task.id);
  const done = task.status === "completed";
  const overdue = !done && task.dueDate && task.dueDate < todayKey();
  return (
    <div className={cn("flex items-center gap-2 rounded-lg border bg-card px-3 py-2.5", done && "opacity-60")}>
      <button
        onClick={() => toggleTaskComplete(task.id)}
        aria-label={done ? `Reopen ${task.title}` : `Complete ${task.title}`}
        className="shrink-0"
      >
        {done ? <CheckCircle2 size={20} className="text-primary" /> : <Circle size={20} className="text-muted-foreground" />}
      </button>
      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className={cn("block truncate text-sm font-medium", done && "line-through")}>{task.title}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          {task.dueDate && (
            <span className={cn("inline-flex items-center gap-0.5", overdue && "font-semibold text-destructive")}>
              <Clock size={11} /> {task.dueDate}{task.dueTime ? ` ${task.dueTime}` : ""}
            </span>
          )}
          {task.category && <span>· {task.category}</span>}
          {hasNotes && <NotebookPen size={12} aria-label="Has notes" />}
        </span>
      </button>
      <Badge tone={task.priority === "high" ? "warn" : task.priority === "medium" ? "default" : "muted"}>{task.priority}</Badge>
      <button
        onClick={() => {
          const t = createTimer({ taskId: task.id, mode: "focus" });
          startTimer(t.id);
        }}
        aria-label={`Start focus session for ${task.title}`}
        className="shrink-0 rounded-md p-1.5 hover:bg-secondary"
      >
        <Play size={15} className="text-primary" />
      </button>
    </div>
  );
}

function TaskDetails({ task, onClose }: { task: Task; onClose: () => void }) {
  const { updateTask, deleteTask, toggleTaskComplete, notes, addNote, updateNote, deleteNote, sessions, createTimer, startTimer } = useApp();
  const { openEdit } = useQuickAdd();
  const [noteText, setNoteText] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const taskNotes = notes.filter((n) => n.taskId === task.id).sort((a, b) => b.createdAt - a.createdAt);
  const taskSessions = sessions.filter((s) => s.taskId === task.id).sort((a, b) => b.startedAt - a.startedAt);

  const saveNote = () => {
    const parsed = noteSchema.safeParse({ content: noteText });
    if (!parsed.success) {
      setNoteError(parsed.error.issues[0]?.message ?? "Invalid note.");
      return;
    }
    addNote(task.id, parsed.data.content);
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
        <Badge tone={task.status === "completed" ? "success" : task.status === "in_progress" ? "accent" : "default"}>
          {task.status === "todo" ? "To do" : task.status === "in_progress" ? "In progress" : "Completed"}
        </Badge>
        <Badge tone={task.priority === "high" ? "warn" : "muted"}>{task.priority}</Badge>
        {task.dueDate && <Badge tone="outline">{task.dueDate}{task.dueTime ? ` · ${task.dueTime}` : ""}</Badge>}
        {task.category && <Badge tone="outline">{task.category}</Badge>}
      </div>
      {task.description && <p className="mt-2 whitespace-pre-wrap text-sm">{task.description}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => toggleTaskComplete(task.id)}>
          {task.status === "completed" ? "Reopen" : "Complete"}
        </Button>
        <Button size="sm" variant="outline" onClick={() => updateTask(task.id, { status: task.status === "in_progress" ? "todo" : "in_progress" })}>
          {task.status === "in_progress" ? "Move to To do" : "Start progress"}
        </Button>
        <Button size="sm" variant="outline" onClick={() => { openEdit(task); onClose(); }}>
          Edit
        </Button>
        <Button size="sm" variant="outline" onClick={() => { const t = createTimer({ taskId: task.id, mode: "focus" }); startTimer(t.id); onClose(); }}>
          <Play size={13} /> Focus
        </Button>
        <Button size="sm" variant="destructive" onClick={() => setConfirmDelete(true)}>
          <Trash2 size={13} /> Delete
        </Button>
      </div>

      <h3 className="mt-5 text-sm font-semibold">Notes ({taskNotes.length})</h3>
      <div className="mt-2 flex gap-2">
        <Textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add a note — progress, links, thoughts…" aria-label="New note" />
      </div>
      <FieldError message={noteError ?? undefined} />
      <div className="mt-2 flex justify-end">
        <Button size="sm" onClick={saveNote} disabled={!noteText.trim()}>
          Add note
        </Button>
      </div>
      <div className="mt-2 flex flex-col gap-2">
        {taskNotes.length === 0 && <p className="text-xs text-muted-foreground">No notes yet. Notes capture running thoughts; the description above explains what the task is.</p>}
        {taskNotes.map((n) => (
          <Card key={n.id}>
            <CardContent className="pt-3">
              {editingNoteId === n.id ? (
                <div className="flex flex-col gap-2">
                  <Textarea value={editingContent} onChange={(e) => setEditingContent(e.target.value)} aria-label="Edit note" />
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" onClick={() => setEditingNoteId(null)}>Cancel</Button>
                    <Button size="sm" onClick={() => saveEdit(n.id)}>Save</Button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="whitespace-pre-wrap text-sm">{n.content}</p>
                  <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span>{new Date(n.updatedAt).toLocaleString()}</span>
                    <button className="font-medium text-primary hover:underline" onClick={() => { setEditingNoteId(n.id); setEditingContent(n.content); }}>
                      Edit
                    </button>
                    <button className="font-medium text-destructive hover:underline" onClick={() => deleteNote(n.id)}>
                      Delete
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
          <h3 className="mt-5 text-sm font-semibold">Focus sessions ({taskSessions.length})</h3>
          <ul className="mt-2 flex flex-col gap-1 text-xs text-muted-foreground">
            {taskSessions.slice(0, 6).map((s) => (
              <li key={s.id}>
                {new Date(s.startedAt).toLocaleDateString()} · {Math.round(s.elapsedSec / 60)} min · {s.status}
              </li>
            ))}
          </ul>
        </>
      )}

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete task?"
        message={`“${task.title}” will be removed. Its notes will be removed too, but recorded focus sessions are kept for analytics.`}
        onConfirm={() => { deleteTask(task.id); onClose(); }}
      />
    </Dialog>
  );
}
