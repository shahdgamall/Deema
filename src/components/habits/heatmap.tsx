"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { heatmapYear, weeksOf } from "@/domain/heatmap";
import type { Habit, HabitCompletion } from "@/domain/types";
import { todayKey } from "@/domain/dates";
import { Button } from "@/components/ui/button";

const LEVEL_VAR = ["var(--heat-0)", "var(--heat-1)", "var(--heat-2)", "var(--heat-3)", "var(--heat-4)"];

export function Heatmap({ habits, completions }: { habits: Habit[]; completions: HabitCompletion[] }) {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const today = todayKey();

  const cells = useMemo(() => heatmapYear(year, habits, completions, today), [year, habits, completions, today]);
  const weeks = useMemo(() => weeksOf(cells), [cells]);
  const totalDone = cells.filter((c) => c.verdict === "success").length;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {totalDone} perfect day{totalDone === 1 ? "" : "s"} in {year} · required habits only
        </p>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => setYear((y) => y - 1)} aria-label={`Previous year, ${year - 1}`}>
            <ChevronLeft size={16} />
          </Button>
          <span className="min-w-12 text-center text-sm font-semibold tabular-nums" aria-live="polite">{year}</span>
          <Button variant="ghost" size="icon" onClick={() => setYear((y) => Math.min(thisYear + 1, y + 1))} aria-label={`Next year, ${year + 1}`} disabled={year >= thisYear + 1}>
            <ChevronRight size={16} />
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto pb-1" role="img" aria-label={`Habit consistency heatmap for ${year}`}>
        <div className="flex min-w-max gap-[3px]">
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-[3px]">
              {week.map((cell) => (
                <span
                  key={cell.date}
                  title={`${cell.date}: ${cell.total === 0 ? "no required habits scheduled" : `${cell.done}/${cell.total} required habits done`}`}
                  className="h-3 w-3 rounded-[3px] border"
                  style={{
                    backgroundColor: LEVEL_VAR[cell.level],
                    borderStyle: cell.total === 0 ? "dashed" : "solid",
                    opacity: cell.date > today && year === thisYear ? 0.45 : 1,
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground" aria-hidden>
        <span>Less</span>
        {LEVEL_VAR.map((c, i) => (
          <span key={i} className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: c }} />
        ))}
        <span>All done</span>
        <span className="ml-2 inline-block h-3 w-3 rounded-[3px] border border-dashed" /> no habits
      </div>
    </div>
  );
}
