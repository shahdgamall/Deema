"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useT } from "@/i18n";

export interface StudyDayPoint {
  date: string;
  min: number;
}

/** Study minutes by day — theme tokens only, no raw colors. */
export function StudyChart({ points }: { points: StudyDayPoint[] }) {
  const { t } = useT();
  if (points.length === 0) {
    return <p className="text-xs text-muted-foreground">{t.learn.emptyChart}</p>;
  }
  const data = points.map((p) => ({ ...p, label: p.date.slice(5) }));
  return (
    <div className="h-48 w-full" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis dataKey="label" tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" />
          <YAxis tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" />
          <Tooltip
            contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
            labelFormatter={(l) => String(l)}
          />
          <Bar dataKey="min" name={t.learn.minAbbr} fill="var(--primary)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
