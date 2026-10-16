"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Check, ExternalLink, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { todayKey, addDaysToKey } from "@/domain/dates";
import { checkPlanFeasibility, estimateCompletionDate } from "@/domain/learning/projects";
import type { LearningTask } from "@/domain/types";
import { projectProgressSummary } from "@/domain/learning/progress";
import { generateSchedule, proposeReschedule } from "@/domain/learning/scheduler";
import { learningTotals, plannedVsActual } from "@/domain/learning/analytics";
import { parseDurationInput, watchUrlAt } from "@/domain/learning/youtube";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { ProjectDialog } from "@/components/learn/project-dialog";
import { ResourceDialog } from "@/components/learn/resource-dialog";
import { UnitDialog } from "@/components/learn/unit-dialog";
import { StudyChart } from "@/components/learn/study-chart";
import { extractPdfStructure } from "@/lib/pdf-import";
import { deleteLearningFile, getLearningFile, putLearningFile } from "@/lib/learning-files";

export default function ProjectPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { t, num } = useT();
  const store = useApp();
  const {
    learningProjects, learningResources, learningUnits, learningTasks,
    tasks, sessions, notes, toggleTaskComplete, deleteNote,
    createLearningTask, rescheduleLearningTask, deleteLearningTask, recordLearningProgress,
    deleteLearningProject, deleteLearningResource, deleteLearningUnit, toggleLearningUnitComplete,
    addLearningUnit, updateLearningUnit, updateLearningResource,
    createTimer, startTimer,
  } = store;

  const [showEdit, setShowEdit] = useState(false);
  const [showResource, setShowResource] = useState(false);
  const [unitFor, setUnitFor] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmRes, setConfirmRes] = useState<string | null>(null);
  const [actualByTask, setActualByTask] = useState<Record<string, string>>({});
  const [stoppedByTask, setStoppedByTask] = useState<Record<string, string>>({});
  const [stopMsgByTask, setStopMsgByTask] = useState<Record<string, string>>({});
  const [reschedNotice, setReschedNotice] = useState(false);
  const [newDateByTask, setNewDateByTask] = useState<Record<string, string>>({});
  const [pdfBusy, setPdfBusy] = useState<string | null>(null);
  const [pdfMsg, setPdfMsg] = useState<{ id: string; text: string } | null>(null);
  const [noteQuery, setNoteQuery] = useState("");
  const [noteRes, setNoteRes] = useState("all");
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editingUnitTitle, setEditingUnitTitle] = useState("");

  const projectId = params.id;
  const project = learningProjects.find((p) => p.id === projectId);
  const resources = learningResources.filter((r) => r.projectId === projectId);
  const units = learningUnits.filter((u) => u.projectId === projectId).sort((a, b) => a.order - b.order);
  const ltasks = learningTasks.filter((x) => x.projectId === projectId).sort((a, b) => (a.scheduledDate < b.scheduledDate ? -1 : 1));
  const findTask = (id: string) => tasks.find((x) => x.id === id);
  const findRes = (id: string) => resources.find((r) => r.id === id);
  const summary = projectProgressSummary(resources, units);
  const totals = learningTotals(sessions, projectId);
  const today = todayKey();
  const eta = project ? estimateCompletionDate(project, summary.remainingMin, today) : null;
  const feasibility = project ? checkPlanFeasibility(summary.remainingMin, project, today) : null;

  const upcoming = ltasks.filter((lt) => lt.scheduledDate >= today && findTask(lt.taskId)?.status !== "completed");
  const missed = ltasks.filter((lt) => lt.scheduledDate < today && findTask(lt.taskId)?.status !== "completed");
  const projectSessions = sessions.filter((s) => s.projectId === projectId).slice(-8).reverse();
  const chartPoints = (() => {
    const byDay = new Map(totals.byDay.map((d) => [d.date, Math.round(d.focusSec / 60)]));
    const pts: { date: string; min: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const date = addDaysToKey(today, -i);
      pts.push({ date, min: byDay.get(date) ?? 0 });
    }
    return pts;
  })();
  const pva = plannedVsActual(ltasks, tasks, sessions.filter((s) => s.projectId === projectId));
  const projectTaskIds = new Set(ltasks.map((x) => x.taskId));
  const projectNotes = notes
    .filter((n) => projectTaskIds.has(n.taskId) || n.projectId === projectId)
    .filter((n) => noteRes === "all" || n.resourceId === noteRes)
    .filter((n) => !noteQuery.trim() || n.content.toLowerCase().includes(noteQuery.trim().toLowerCase()))
    .sort((a, b) => b.createdAt - a.createdAt);

  if (!project) {
    return (
      <div className="flex flex-col gap-3">
        <Link href="/learn" className="text-sm text-primary underline-offset-2 hover:underline">← {t.learn.title}</Link>
        <p className="text-sm text-muted-foreground">—</p>
      </div>
    );
  }

  const startFocus = (ltId: string) => {
    const lt = learningTasks.find((x) => x.id === ltId);
    if (!lt) return;
    const timer = createTimer({ taskId: lt.taskId, learningTaskId: lt.id, projectId: lt.projectId, resourceId: lt.resourceId });
    startTimer(timer.id);
    router.push(`/focus/session/${timer.id}`);
  };

  /** Instant-open link for video tasks (timestamped at today's start). */
  const openLinkFor = (lt: LearningTask) => {
    if (lt.startSec == null) return null;
    const fromUnits = lt.unitIds.map((id) => units.find((u) => u.id === id)).find((u) => u?.url)?.url;
    const base = fromUnits ?? findRes(lt.resourceId)?.url;
    if (!base) return null;
    return watchUrlAt(base, lt.startSec);
  };

  const saveStopped = (lt: LearningTask) => {
    const raw = (stoppedByTask[lt.id] ?? "").trim();
    if (!raw) return;
    if (lt.startSec != null) {
      const sec = parseDurationInput(raw);
      if (sec == null) {
        setStopMsgByTask((p) => ({ ...p, [lt.id]: t.errors.invalid }));
        return;
      }
      recordLearningProgress(lt.id, { stoppedSec: sec });
    } else if (lt.startPage != null) {
      const page = Math.floor(Number(raw));
      if (!Number.isFinite(page) || page < 1) {
        setStopMsgByTask((p) => ({ ...p, [lt.id]: t.errors.invalid }));
        return;
      }
      recordLearningProgress(lt.id, { stoppedPage: page });
    } else {
      return;
    }
    setStoppedByTask((p) => ({ ...p, [lt.id]: "" }));
    setStopMsgByTask((p) => ({ ...p, [lt.id]: t.learn.stoppedSaved }));
  };

  const handleGenerate = () => {
    // Units already covered by unfinished tasks are not re-planned.
    const covered = new Set<string>();
    for (const lt of ltasks) {
      const linked = findTask(lt.taskId);
      if (linked && linked.status !== "completed") for (const u of lt.unitIds) covered.add(u);
    }
    const openUnits = units.filter((u) => u.completedAt == null && !covered.has(u.id));
    if (openUnits.length === 0) return;
    const booked: Record<string, number> = {};
    for (const lt of ltasks) {
      const linked = findTask(lt.taskId);
      if (linked && linked.status !== "completed" && lt.scheduledDate >= today) {
        booked[lt.scheduledDate] = (booked[lt.scheduledDate] ?? 0) + lt.plannedMin;
      }
    }
    const plan = generateSchedule({ project, resources, units: openUnits, fromDate: today, bookedMinPerDate: booked });
    for (const p of plan) {
      const res = findRes(p.resourceId);
      const names = p.unitIds.map((id) => openUnits.find((u) => u.id === id)?.title ?? "").filter(Boolean).slice(0, 2).join(", ");
      createLearningTask({
        title: `${res?.title ?? ""}${names ? ` — ${names}` : ""}`.slice(0, 140) || res?.title || project.title,
        projectId: project.id,
        resourceId: p.resourceId,
        unitIds: p.unitIds,
        plannedMin: p.plannedMin,
        scheduledDate: p.date,
        plannedRange: p.plannedRange,
        startSec: p.startSec,
        endSec: p.endSec,
        startPage: p.startPage,
        endPage: p.endPage,
      });
    }
  };

  const handleRescheduleMissed = () => {
    const booked: Record<string, number> = {};
    for (const lt of upcoming) booked[lt.scheduledDate] = (booked[lt.scheduledDate] ?? 0) + lt.plannedMin;
    const moves = proposeReschedule(
      project,
      missed.map((lt) => ({ learningTaskId: lt.id, scheduledDate: lt.scheduledDate, plannedMin: lt.plannedMin })),
      today,
      booked,
    );
    for (const m of moves) rescheduleLearningTask(m.learningTaskId, m.to);
    setReschedNotice(true);
  };

  const uploadPdf = async (resourceId: string, file: File | undefined) => {
    if (!file) return;
    setPdfBusy(resourceId);
    setPdfMsg(null);
    try {
      const structure = await extractPdfStructure(file);
      await putLearningFile(resourceId, file, file.name);
      updateLearningResource(resourceId, { totalPages: structure.pages, fileId: resourceId });
      const tops = structure.chapters.filter((c) => c.depth === 0);
      const use = tops.length > 0 ? tops : structure.chapters.slice(0, 20);
      if (use.length > 0) {
        const each = Math.max(5, Math.round((findRes(resourceId)?.studyEstimateMin ?? structure.pages) / use.length));
        const base = units.filter((u) => u.resourceId === resourceId).length;
        use.forEach((c, i) => {
          const next = use[i + 1];
          addLearningUnit(project.id, resourceId, {
            title: c.title.slice(0, 140),
            kind: "chapter",
            order: base + i,
            startPage: c.page > 0 ? c.page : undefined,
            endPage: next && next.page > c.page ? next.page - 1 : undefined,
            estMin: each,
          });
        });
        setPdfMsg({ id: resourceId, text: `${structure.pages} ${t.learn.pdfPages} · ${use.length} ${t.learn.units}` });
      } else {
        setPdfMsg({ id: resourceId, text: t.learn.pdfScannedNote });
      }
    } catch {
      setPdfMsg({ id: resourceId, text: t.learn.pdfError });
    } finally {
      setPdfBusy(null);
    }
  };

  const openPdf = async (resourceId: string) => {
    setPdfMsg(null);
    const blob = await getLearningFile(resourceId);
    if (blob) {
      window.open(URL.createObjectURL(blob), "_blank", "noopener");
    } else {
      setPdfMsg({ id: resourceId, text: t.learn.pdfReattach });
    }
  };

  const saveUnitTitle = (unitId: string) => {
    const name = editingUnitTitle.trim().slice(0, 140);
    if (name) updateLearningUnit(unitId, { title: name });
    setEditingUnitId(null);
    setEditingUnitTitle("");
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Link href="/learn" aria-label={t.common.back} className="rounded-md border p-2 hover:bg-secondary">
          <ArrowLeft size={16} className="rtl:-scale-x-100" />
        </Link>
        <div className="min-w-0 flex-1">
          <h2 className="font-display truncate text-2xl font-bold" dir="auto">{project.title}</h2>
          {project.description && <p className="truncate text-xs text-muted-foreground" dir="auto">{project.description}</p>}
        </div>
        <Button variant="outline" onClick={() => setShowEdit(true)}>{t.common.edit}</Button>
        <Button variant="ghost" size="icon" onClick={() => setConfirmDelete(true)} aria-label={t.common.delete}>
          <Trash2 size={16} />
        </Button>
      </div>

      {feasibility && !feasibility.feasible && (
        <Card>
          <CardContent className="pt-4 text-sm">
            <p className="font-bold text-destructive">{t.learn.unrealistic}</p>
            <p className="text-muted-foreground">{num(feasibility.deficitMin)} {t.learn.deficitMsg}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t.learn.suggestionExtend} · {t.learn.suggestionBudget} · {t.learn.suggestionScope} ({num(feasibility.extraDaysNeeded)} {t.learn.extraDays})
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardContent className="pt-4">
          <p className="text-xs text-muted-foreground">{t.learn.remainingLabel}</p>
          <p className="font-display text-2xl font-bold tabular-nums">{num(summary.remainingMin)} {t.learn.minAbbr}</p>
          <p className="text-xs text-muted-foreground">{num(summary.completedUnits)}/{num(summary.totalUnits)} {t.learn.progressUnits}</p>
          <Progress value={summary.unitRate ?? 0} />
        </CardContent></Card>
        <Card><CardContent className="pt-4">
          <p className="text-xs text-muted-foreground">{t.learn.etaLabel}</p>
          <p className="font-display text-2xl font-bold">{eta ?? "—"}</p>
          <p className="text-xs text-muted-foreground">{t.learn.totalStudyTime}: {num(Math.floor(totals.focusSec / 60))} {t.learn.minAbbr}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-4">
          <p className="text-xs text-muted-foreground">{t.learn.sessionsDone}</p>
          <p className="font-display text-2xl font-bold tabular-nums">{num(totals.sessions)}</p>
          <p className="text-xs text-muted-foreground">{num(totals.activeDays)} {t.learn.activeDays}</p>
        </CardContent></Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{t.learn.chartTitle}</CardTitle></CardHeader>
          <CardContent>
            <StudyChart points={chartPoints} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t.learn.plannedVsActual}</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            <div className="flex items-baseline justify-between">
              <span className="text-muted-foreground">{t.learn.plannedL}</span>
              <span className="font-bold tabular-nums">{num(pva.plannedMin)} {t.learn.minAbbr}</span>
            </div>
            <Progress value={pva.plannedMin === 0 ? 0 : Math.min(1, pva.actualMin / pva.plannedMin)} />
            <div className="flex items-baseline justify-between">
              <span className="text-muted-foreground">{t.learn.actualL}</span>
              <span className="font-bold tabular-nums">{num(pva.actualMin)} {t.learn.minAbbr}</span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-muted-foreground">{t.learn.completionRate}</span>
              <span className="font-bold tabular-nums">
                {pva.completionRate == null ? "—" : `${num(Math.round(pva.completionRate * 100))}%`}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {missed.length > 0 && (
        <Card>
          <CardHeader><CardTitle>{t.learn.missedTitle} ({num(missed.length)})</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-2">
            <p className="text-xs text-muted-foreground">{t.learn.missedMsg}</p>
            <div><Button variant="accent" onClick={handleRescheduleMissed}>{t.learn.reschedule}</Button></div>
            {reschedNotice && <p className="text-xs text-primary" role="status">{t.learn.rescheduled}</p>}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>{t.learn.upcoming}</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-2">
          {upcoming.length === 0 ? <p className="text-sm text-muted-foreground">{t.learn.noUpcoming}</p> : upcoming.map((lt) => {
            const task = findTask(lt.taskId);
            if (!task) return null;
            const openLink = openLinkFor(lt);
            const isVideo = lt.startSec != null;
            const isBook = !isVideo && lt.startPage != null;
            return (
              <div key={lt.id} className="flex flex-col gap-2 rounded-lg border px-3 py-2">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold" dir="auto">{task.title}</p>
                    <p className="text-xs text-muted-foreground">{lt.scheduledDate}{lt.plannedRange ? ` · ${lt.plannedRange}` : ""} · {num(lt.plannedMin)} {t.learn.minAbbr}</p>
                    {openLink && (
                      <a
                        href={openLink}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-0.5 inline-flex items-center gap-1 text-xs font-bold text-primary underline-offset-2 hover:underline"
                      >
                        <ExternalLink size={12} /> {t.learn.openVideo}
                      </a>
                    )}
                  </div>
                  <Button size="sm" variant="accent" onClick={() => startFocus(lt.id)}><Play size={14} /> {t.learn.startFocus}</Button>
                  <Button size="sm" variant="ghost" onClick={() => toggleTaskComplete(task.id)} aria-label={t.learn.completeUnitFirst}><Check size={14} /></Button>
                  <Button size="sm" variant="ghost" onClick={() => deleteLearningTask(lt.id)} aria-label={t.common.delete}><Trash2 size={14} /></Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    value={newDateByTask[lt.id] ?? lt.scheduledDate}
                    type="date"
                    onChange={(e) => setNewDateByTask((p) => ({ ...p, [lt.id]: e.target.value }))}
                    className="h-8 w-40"
                    aria-label={t.learn.reschedule}
                  />
                  <Button size="sm" variant="outline" onClick={() => { const d = newDateByTask[lt.id]; if (d) rescheduleLearningTask(lt.id, d); }}>{t.learn.reschedule}</Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    value={actualByTask[lt.id] ?? lt.actualRange ?? ""}
                    onChange={(e) => setActualByTask((p) => ({ ...p, [lt.id]: e.target.value }))}
                    placeholder={t.learn.actualRangePh}
                    className="h-8 min-w-40 flex-1"
                    aria-label={t.learn.actualRangeLabel}
                    dir="auto"
                  />
                  <Button size="sm" variant="outline" onClick={() => recordLearningProgress(lt.id, { actualRange: actualByTask[lt.id] ?? "" })}>{t.learn.saveProgress}</Button>
                </div>
                {(isVideo || isBook) && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      value={stoppedByTask[lt.id] ?? ""}
                      onChange={(e) => { setStoppedByTask((p) => ({ ...p, [lt.id]: e.target.value })); setStopMsgByTask((p) => ({ ...p, [lt.id]: "" })); }}
                      placeholder={isVideo ? t.learn.stoppedVideoPh : t.learn.stoppedPagePh}
                      className="h-8 w-36"
                      aria-label={t.learn.stoppedAt}
                      dir="ltr"
                    />
                    <Button size="sm" variant="outline" onClick={() => saveStopped(lt)}>{t.learn.stoppedAt}</Button>
                    {stopMsgByTask[lt.id] && <span className="text-[11px] text-muted-foreground" role="status">{stopMsgByTask[lt.id]}</span>}
                  </div>
                )}
              </div>
            );
          })}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button variant="accent" onClick={handleGenerate}>{ltasks.length === 0 ? t.learn.generatePlan : t.learn.regeneratePlan}</Button>
            <span className="text-xs text-muted-foreground">{t.learn.planExplains}</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>{t.learn.resources}</CardTitle>
            <Button size="sm" variant="outline" onClick={() => setShowResource(true)}><Plus size={14} /> {t.learn.addResource}</Button>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {resources.length === 0 && <p className="text-sm text-muted-foreground">{t.learn.noResources}</p>}
          {resources.map((r) => {
            const runits = units.filter((u) => u.resourceId === r.id);
            return (
              <div key={r.id} className="rounded-lg border p-3">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold" dir="auto">{r.title}</p>
                    <p className="text-xs text-muted-foreground">{r.type} · {num(runits.filter((u) => u.completedAt != null).length)}/{num(runits.length)}</p>
                  </div>
                  <Badge tone={r.status === "completed" ? "success" : "outline"}>{r.status === "completed" ? t.learn.statusCompleted : r.status === "in_progress" ? t.learn.statusInProgress : t.learn.statusNotStarted}</Badge>
                  <Button size="sm" variant="ghost" onClick={() => setUnitFor(r.id)}><Plus size={14} /> {t.learn.addUnit}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirmRes(r.id)} aria-label={t.common.delete}><Trash2 size={14} /></Button>
                </div>
                {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="text-xs text-primary underline-offset-2 hover:underline" dir="ltr">{r.url.slice(0, 60)}</a>}
                {r.type === "pdf" && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-input px-2.5 text-xs font-bold hover:bg-secondary">
                      <input
                        type="file"
                        accept="application/pdf"
                        className="sr-only"
                        onChange={(e) => {
                          void uploadPdf(r.id, e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                      {pdfBusy === r.id ? t.learn.pdfReading : t.learn.pdfUpload}
                    </label>
                    {r.fileId && (
                      <Button size="sm" variant="outline" onClick={() => void openPdf(r.id)}>{t.learn.pdfOpen}</Button>
                    )}
                    {r.totalPages != null && (
                      <span className="text-[11px] tabular-nums text-muted-foreground">{num(r.totalPages)} {t.learn.pdfPages}</span>
                    )}
                  </div>
                )}
                {pdfMsg?.id === r.id && <p className="mt-1 text-[11px] text-muted-foreground" role="status">{pdfMsg.text}</p>}
                <div className="mt-2 flex flex-col gap-1">
                  {runits.length === 0 && <p className="text-xs text-muted-foreground">{t.learn.noUnits}</p>}
                  {runits.map((u) => (
                    <div key={u.id} className="flex items-center gap-2 rounded-md bg-secondary/50 px-2 py-1.5">
                      <button
                        onClick={() => toggleLearningUnitComplete(u.id)}
                        aria-pressed={u.completedAt != null}
                        aria-label={`${u.completedAt != null ? t.learn.markOpen : t.learn.markDone}: ${u.title}`}
                        className={`flex h-5 w-5 items-center justify-center rounded-full border ${u.completedAt != null ? "bg-primary text-primary-foreground" : "bg-card"}`}
                      >
                        {u.completedAt != null && <Check size={12} />}
                      </button>
                      {editingUnitId === u.id ? (
                        <span className="flex min-w-0 flex-1 items-center gap-1">
                          <Input
                            value={editingUnitTitle}
                            onChange={(e) => setEditingUnitTitle(e.target.value)}
                            aria-label={t.learn.titleLabel}
                            dir="auto"
                            className="h-7 min-w-0 flex-1 text-xs"
                            autoFocus
                            onKeyDown={(e) => { if (e.key === "Enter") saveUnitTitle(u.id); }}
                          />
                          <Button size="sm" variant="ghost" onClick={() => saveUnitTitle(u.id)} aria-label={t.common.save}><Check size={12} /></Button>
                        </span>
                      ) : (
                        <span className="min-w-0 flex-1 truncate text-xs font-medium" dir="auto">{u.title} · {num(u.estMin)}{t.learn.minAbbr}</span>
                      )}
                      {editingUnitId !== u.id && (
                        <Button size="sm" variant="ghost" onClick={() => { setEditingUnitId(u.id); setEditingUnitTitle(u.title); }} aria-label={`${t.common.edit}: ${u.title}`}><Pencil size={12} /></Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => deleteLearningUnit(u.id)} aria-label={`${t.common.delete}: ${u.title}`}><Trash2 size={12} /></Button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{t.learn.notesTitle} ({num(projectNotes.length)})</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Input
              value={noteQuery}
              onChange={(e) => setNoteQuery(e.target.value)}
              placeholder={t.learn.notesSearch}
              aria-label={t.learn.notesSearch}
              className="h-8 min-w-36 flex-1"
              dir="auto"
            />
            <Select
              value={noteRes}
              onChange={setNoteRes}
              label={t.learn.notesTitle}
              className="w-40"
              options={[
                { value: "all", label: t.learn.notesAll },
                ...resources.map((r) => ({ value: r.id, label: r.title })),
              ]}
            />
          </div>
          {projectNotes.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t.learn.notesEmpty}</p>
          ) : (
            projectNotes.slice(0, 20).map((n) => {
              const from = findTask(n.taskId)?.title;
              const res = n.resourceId ? findRes(n.resourceId)?.title : undefined;
              return (
                <div key={n.id} className="rounded-lg border px-3 py-2">
                  <p dir="auto" className="whitespace-pre-wrap text-sm">{n.content}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                    {from && <span dir="auto" className="font-medium">{from}</span>}
                    {res && <Badge tone="outline"><span dir="auto">{res}</span></Badge>}
                    {n.page != null && <Badge tone="outline">{t.learn.notePage} {num(n.page)}</Badge>}
                    {n.atSec != null && <Badge tone="outline">{t.learn.noteAt} {num(Math.floor(n.atSec / 60))}:{String(Math.floor(n.atSec % 60)).padStart(2, "0")}</Badge>}
                    <button onClick={() => deleteNote(n.id)} aria-label={`${t.common.delete}`} className="ms-auto rounded-md p-1 hover:bg-secondary">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{t.learn.recentSessions}</CardTitle></CardHeader>        <CardContent className="flex flex-col gap-1">
          {projectSessions.length === 0 ? <p className="text-sm text-muted-foreground">{t.learn.emptySessions}</p> : projectSessions.map((s) => (
            <div key={s.id} className="flex items-center justify-between text-sm">
              <span className="text-xs text-muted-foreground">{new Date(s.startedAt).toLocaleDateString()}</span>
              <span className="text-xs tabular-nums">{num(Math.round(s.elapsedSec / 60))} {t.learn.minAbbr} · {s.status}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      {showEdit && <ProjectDialog open onClose={() => setShowEdit(false)} editing={project} />}
      {showResource && <ResourceDialog open onClose={() => setShowResource(false)} projectId={project.id} />}
      {unitFor && (
        <UnitDialog
          open
          onClose={() => setUnitFor(null)}
          projectId={project.id}
          resourceId={unitFor}
          nextOrder={units.filter((u) => u.resourceId === unitFor).length}
        />
      )}
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={t.learn.deleteProject}
        message={`${project.title} ${t.learn.deleteProjectMsg}`}
        onConfirm={() => { for (const r of resources) void deleteLearningFile(r.id); deleteLearningProject(project.id); router.push("/learn"); }}
      />
      <ConfirmDialog
        open={confirmRes != null}
        onClose={() => setConfirmRes(null)}
        title={t.learn.deleteResource}
        message={t.learn.deleteResourceMsg}
        onConfirm={() => { if (confirmRes) { void deleteLearningFile(confirmRes); deleteLearningResource(confirmRes); } }}
      />
      <div className="hidden"><Label>{t.learn.notes}</Label></div>
    </div>
  );
}
