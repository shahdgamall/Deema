"use client";

import "@fontsource/amiri-quran";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { todayKey } from "@/domain/dates";
import { KAHF_HABIT_ID, groupVersesByPage, kahfCacheKey, parseKahfPayload, type KahfSurah } from "@/domain/kahf";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { DeemaLoader } from "@/components/ui/deema-loader";

const ENDPOINT = "https://api.alquran.cloud/v1/surah/18/quran-uthmani";

function loadCached(): KahfSurah | null {
  try {
    const raw = window.localStorage.getItem(kahfCacheKey());
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<KahfSurah>;
    if (!data || !Array.isArray(data.verses) || data.verses.length === 0) return null;
    return {
      bismillah: typeof data.bismillah === "string" ? data.bismillah : null,
      verses: data.verses.filter((v) => typeof v?.number === "number" && typeof v?.text === "string"),
    };
  } catch {
    return null;
  }
}

type Phase = "loading" | "error" | "ready";

/**
 * Pure mushaf reader: the fixed Friday habit opens the surah page by
 * printed mushaf page (293–304), Bismillah as the opening heading.
 * No counters, no progress tracking — read, and mark the habit done
 * explicitly when finished.
 */
export default function KahfPage() {
  const { habits, completions, toggleHabitDate } = useApp();
  const { t, num } = useT();
  const today = todayKey();

  const habit = habits.find((h) => (h.readerKind === "kahf" || h.id === KAHF_HABIT_ID) && h.status === "active")
    ?? habits.find((h) => h.readerKind === "kahf" || h.id === KAHF_HABIT_ID);

  const [phase, setPhase] = useState<Phase>("loading");
  const [surah, setSurah] = useState<KahfSurah | null>(null);
  const [stale, setStale] = useState(false);
  const [pageIdx, setPageIdx] = useState(0);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhase("loading");
    fetch(ENDPOINT)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((json) => {
        if (cancelled) return;
        const parsed = parseKahfPayload(json);
        if (parsed.verses.length === 0) throw new Error("empty");
        try {
          window.localStorage.setItem(kahfCacheKey(), JSON.stringify(parsed));
        } catch {
          // storage full/blocked — reading still works for this visit
        }
        setSurah(parsed);
        setStale(false);
        setPageIdx(0);
        setPhase("ready");
      })
      .catch(() => {
        if (cancelled) return;
        const cached = loadCached();
        if (cached) {
          setSurah(cached);
          setStale(true);
          setPageIdx(0);
          setPhase("ready");
        } else {
          setPhase("error");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const habitDoneToday = habit != null && completions.some(
    (c) => c.habitId === habit.id && c.localDate === today && c.status === "completed",
  );

  const pages = surah ? groupVersesByPage(surah.verses) : [];
  const page = pages[Math.min(pageIdx, Math.max(0, pages.length - 1))];
  const atFirst = pageIdx <= 0;
  const atLast = pageIdx >= pages.length - 1;
  const go = (dir: 1 | -1) => setPageIdx((i) => Math.min(Math.max(0, pages.length - 1), Math.max(0, i + dir)));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") go(1);
      if (e.key === "ArrowRight") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex items-center gap-2">
        <Link href="/habits" aria-label={t.common.back} className="rounded-lg p-2 hover:bg-secondary">
          <ArrowLeft size={20} className="rtl:rotate-180" />
        </Link>
        <h2 className="font-display text-2xl font-black">{t.kahf.title}</h2>
        {phase === "ready" && surah && (
          <span className="ms-auto text-xs font-bold tabular-nums text-muted-foreground">
            {num(surah.verses.length)} {t.kahf.verses}
          </span>
        )}
      </div>

      {phase === "loading" && (
        <div className="flex justify-center py-16">
          <DeemaLoader />
        </div>
      )}

      {phase === "error" && (
        <EmptyState
          title={t.kahf.loadError}
          message={t.kahf.sourceNote}
          action={
            <Button size="sm" variant="accent" onClick={() => window.location.reload()}>
              {t.kahf.retry}
            </Button>
          }
        />
      )}

      {phase === "ready" && surah && page && (
        <>
          {habitDoneToday ? (
            <Card className="border-primary">
              <CardContent className="pt-4 text-center">
                <p className="font-display text-lg font-bold">{t.kahf.allDoneTitle}</p>
                <p className="text-xs text-muted-foreground">{t.kahf.allDoneMsg}</p>
              </CardContent>
            </Card>
          ) : (
            habit && (
              <div className="flex justify-end">
                <Button
                  variant="accent"
                  onClick={() => toggleHabitDate(habit.id, today)}
                >
                  <Check size={16} /> {t.kahf.finishReading}
                </Button>
              </div>
            )
          )}

          {/* page navigation: right = previous, left = next (RTL book) */}
          <div className="flex items-center justify-between gap-2">
            <Button variant="outline" size="icon" onClick={() => go(-1)} disabled={atFirst} aria-label={t.kahf.prev}>
              <ChevronRight size={18} />
            </Button>
            <p className="text-xs font-bold tabular-nums text-muted-foreground">
              {page.page != null ? `${t.kahf.page} ${num(page.page)} · ` : ""}{num(pageIdx + 1)} / {num(pages.length)}
            </p>
            <Button variant="outline" size="icon" onClick={() => go(1)} disabled={atLast} aria-label={t.kahf.next}>
              <ChevronLeft size={18} />
            </Button>
          </div>

          <Card className="mushaf-page shadow-md">
            <CardContent className="flex min-h-[50dvh] flex-col pt-6">
              {pageIdx === 0 && (
                <div className="mb-4">
                  <p dir="rtl" lang="ar" className="mushaf-title text-center text-[26px] font-bold leading-[2]">
                    {t.kahf.title}
                  </p>
                  {surah.bismillah && (
                    <div className="mx-auto mt-2 max-w-md px-4">
                      <div className="mushaf-cartouche px-4 py-2">
                        <p dir="rtl" lang="ar" className="font-mushaf text-center text-[22px] leading-[2.2]">
                          {surah.bismillah}
                        </p>
                      </div>
                    </div>
                  )}
                  <p dir="rtl" lang="ar" aria-hidden className="mushaf-rule mt-2 text-center text-sm tracking-[0.5em]">
                    ❖ ❖ ❖
                  </p>
                </div>
              )}
              <p dir="rtl" lang="ar" className="font-mushaf flex-1 text-justify text-[21px] leading-[2.8] text-[#141414]">
                {page.verses.map((v) => (
                  <span key={v.number} dir="auto">
                    {v.text}{" "}
                    <span className="ayah-mark whitespace-nowrap" style={{ unicodeBidi: "isolate" }} aria-hidden>
                      ﴿{num(v.number)}﴾
                    </span>{" "}
                  </span>
                ))}
              </p>
              {page.page != null && (
                <div className="mt-4 border-t pt-2 text-center">
                  <span dir="rtl" lang="ar" aria-hidden className="mushaf-rule text-xs">❖</span>{" "}
                  <span className="mushaf-title text-sm font-bold tabular-nums">
                    {num(page.page)}
                  </span>{" "}
                  <span dir="rtl" lang="ar" aria-hidden className="mushaf-rule text-xs">❖</span>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex items-center justify-between gap-2 pb-4">
            <Button variant="outline" size="icon" onClick={() => go(-1)} disabled={atFirst} aria-label={t.kahf.prev}>
              <ChevronRight size={18} />
            </Button>
            <p className="text-[11px] text-muted-foreground">
              {stale ? t.kahf.offlineNote : t.kahf.sourceNote}
            </p>
            <Button variant="outline" size="icon" onClick={() => go(1)} disabled={atLast} aria-label={t.kahf.next}>
              <ChevronLeft size={18} />
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
