"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap, Play, Plus } from "lucide-react";
import { todayKey } from "@/domain/dates";
import { learningTotals } from "@/domain/learning/analytics";
import { projectRemainingMin } from "@/domain/learning/progress";
import { pickEncouragement, cooldownElapsed } from "@/domain/learning/encouragement";
import { lastShownAt, markShown } from "@/lib/encouragement-state";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { ProjectDialog } from "@/components/learn/project-dialog";
import { EncouragementBanner } from "@/components/learn/encouragement-banner";

export default function LearnPage() {
  const { t, num } = useT();
  const router = useRouter();
  const {
    learningProjects, learningResources, learningUnits, learningTasks,
    tasks, sessions, preferences, createTimer, startTimer,
  } = useApp();
  const [showNew, setShowNew] = useState(false);
  const [welcomeGone, setWelcomeGone] = useState(false);
  const [nowMs] = useState(() => Date.now());
  const today = todayKey();

  const todaysTasks = learningTasks.filter((lt) => lt.scheduledDate === today);
  const plannedToday = todaysTasks.reduce((a, x) => a + x.plannedMin, 0);
  const findTask = (id: string) => tasks.find((x) => x.id === id);
  const remainingToday = todaysTasks.filter((lt) => findTask(lt.taskId)?.status !== "completed").length;
  const totals = learningTotals(sessions);
  const findProject = (id: string) => learningProjects.find((p) => p.id === id);
  const active = learningProjects.filter((p) => p.status === "active" || p.status === "not_started");
  const recent = sessions.filter((s) => s.projectId != null).slice(-5).reverse();
  const lastStudy = sessions.filter((s) => s.projectId != null).reduce<number | null>((a, s) => (a == null || s.startedAt > a ? s.startedAt : a), null);
  const daysSince = lastStudy == null ? null : Math.floor((nowMs - lastStudy) / (24 * 3600 * 1000));
  const welcome = daysSince != null && daysSince >= 3
    ? pickEncouragement("return_after_miss", { sessionCount: totals.sessions, taskCount: 0, daysSinceLastStudy: daysSince })
    : null;
  const showWelcome =
    !welcomeGone && welcome != null && (preferences.encouragementEnabled ?? true) && cooldownElapsed(lastShownAt("subtle"), nowMs, "subtle");
  const welcomeMsg = welcome ? (t.learn.encourage as Record<string, string>)[welcome.key] : undefined;

  const startFocus = (ltId: string) => {
    const lt = learningTasks.find((x) => x.id === ltId);
    if (!lt) return;
    const timer = createTimer({ taskId: lt.taskId, learningTaskId: lt.id, projectId: lt.projectId, resourceId: lt.resourceId });
    startTimer(timer.id);
    router.push(`/focus/session/${timer.id}`);
  };

  const doneToday = todaysTasks.length === 0 ? 0 : todaysTasks.filter((lt) => findTask(lt.taskId)?.status === "completed").length / todaysTasks.length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-2xl font-bold">{t.learn.overview}</h2>
        <Button variant="accent" onClick={() => setShowNew(true)}>
          <Plus size={16} /> {t.learn.newProject}
        </Button>
      </div>

      {showWelcome && welcomeMsg && (
        <EncouragementBanner
          message={welcomeMsg}
          tone="subtle"
          onClose={() => { markShown("subtle", nowMs); setWelcomeGone(true); }}
        />
      )}

      <Card>
        <CardHeader><CardTitle>{t.learn.todayPlan}</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-2">
          {todaysTasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.learn.noPlanToday} {t.learn.openProject}</p>
          ) : (
            <>
              <Progress value={doneToday} />
              <p className="text-xs text-muted-foreground">
                {num(plannedToday)} {t.learn.totalPlanned} · {num(remainingToday)} {t.learn.totalRemaining}
              </p>
              {todaysTasks.map((lt) => {
                const task = findTask(lt.taskId);
                const proj = findProject(lt.projectId);
                if (!task) return null;
                return (
                  <div key={lt.id} className="flex items-center gap-2 rounded-lg border px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold" dir="auto">{task.title}</p>
                      <p className="truncate text-xs text-muted-foreground" dir="auto">
                        {proj?.title ?? ""}{lt.plannedRange ? ` · ${lt.plannedRange}` : ""} · {num(lt.plannedMin)} {t.learn.minAbbr}
                      </p>
                    </div>
                    <Badge tone={task.status === "completed" ? "success" : "outline"}>
                      {task.status === "completed" ? t.tasks.completed : t.tasks.todo}
                    </Badge>
                    {task.status !== "completed" && (
                      <Button size="sm" variant="accent" onClick={() => startFocus(lt.id)} aria-label={`${t.learn.startFocus}: ${task.title}`}>
                        <Play size={14} /> {t.learn.startFocus}
                      </Button>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardContent className="pt-4">
          <p className="text-xs text-muted-foreground">{t.learn.totalStudyTime}</p>
          <p className="font-display text-2xl font-bold tabular-nums">{num(Math.floor(totals.focusSec / 60))} {t.learn.minAbbr}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-4">
          <p className="text-xs text-muted-foreground">{t.learn.sessionsDone}</p>
          <p className="font-display text-2xl font-bold tabular-nums">{num(totals.sessions)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-4">
          <p className="text-xs text-muted-foreground">{t.learn.activeDays}</p>
          <p className="font-display text-2xl font-bold tabular-nums">{num(totals.activeDays)}</p>
        </CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle>{t.learn.activeProjects}</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-2">
          {active.length === 0 ? (
            <EmptyState icon={GraduationCap} title={t.learn.noProjects} message={t.learn.noProjectsMsg} action={<Button variant="accent" onClick={() => setShowNew(true)}><Plus size={16} /> {t.learn.newProject}</Button>} />
          ) : (
            active.map((p) => {
              const units = learningUnits.filter((u) => u.projectId === p.id);
              const done = units.filter((u) => u.completedAt != null).length;
              return (
                <Link key={p.id} href={`/learn/${p.id}`} className="flex items-center gap-2 rounded-lg border px-3 py-2 hover:bg-secondary">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold" dir="auto">{p.title}</p>
                    <p className="text-xs text-muted-foreground">{num(done)}/{num(units.length)} {t.learn.progressUnits} · {num(projectRemainingMin(units))} {t.learn.minAbbr}</p>
                  </div>
                  <Badge tone={p.status === "active" ? "primary" : "outline"}>{p.status === "active" ? t.learn.stActive : t.learn.stNotStarted}</Badge>
                </Link>
              );
            })
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{t.learn.recentSessions}</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-2">
          {recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.learn.emptySessions}</p>
          ) : (
            recent.map((s) => {
              const proj = s.projectId ? findProject(s.projectId) : undefined;
              return (
                <div key={s.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                  <span className="truncate font-medium" dir="auto">{proj?.title ?? "—"}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{num(Math.round(s.elapsedSec / 60))} {t.learn.minAbbr}</span>
                </div>
              );
            })
          )}
          {learningResources.length > 0 && <span className="hidden">{learningResources.length}</span>}
        </CardContent>
      </Card>

      {showNew && <ProjectDialog open onClose={() => setShowNew(false)} />}
    </div>
  );
}
