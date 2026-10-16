"use client";

import "@fontsource/amiri-quran";
import "@fontsource/scheherazade-new";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUp, Check } from "lucide-react";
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
 * Pure mushaf reader: the fixed Friday habit opens the whole surah as one
 * flowing page. No counters, no progress tracking — read, and mark the
 * habit done explicitly when finished.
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
  const [showTop, setShowTop] = useState(false);
  // Like quran.com's reader: never paint Uthmani text before its webfont
  // is confirmed loaded — fallback-face shaping is exactly the class of
  // glitch that reads as "wrong diacritics". Loader covers the wait.
  const [fontReady, setFontReady] = useState(false);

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
        setPhase("ready");
      })
      .catch(() => {
        if (cancelled) return;
        const cached = loadCached();
        if (cached) {
          setSurah(cached);
          setStale(true);
          setPhase("ready");
        } else {
          setPhase("error");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    const done = () => {
      if (!cancelled) {
        if (timer) window.clearTimeout(timer);
        setFontReady(true);
      }
    };
    try {
      const load = document.fonts?.load?.('30px "Amiri Quran"', "بِسْمِ ٱللَّهِ");
      if (!load) {
        done();
        return () => {
          cancelled = true;
        };
      }
      timer = window.setTimeout(done, 3500);
      load.then(done, done);
    } catch {
      done();
    }
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const habitDoneToday = habit != null && completions.some(
    (c) => c.habitId === habit.id && c.localDate === today && c.status === "completed",
  );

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

      {(phase === "loading" || (phase === "ready" && !fontReady)) && (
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

      {phase === "ready" && fontReady && surah && (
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

          <div className="flex flex-col gap-6">
            {groupVersesByPage(surah.verses).map((page, i) => (
              <section key={page.page ?? `unpaged-${i}`} aria-label={page.page != null ? `Page ${page.page}` : undefined} className="mushaf-sheet rounded-xl px-5 py-8 sm:px-8">
                {i === 0 && (
                  <div className="mb-4">
                    <p dir="rtl" lang="ar" className="mushaf-title text-center text-[30px] font-bold leading-[2]">
                      {t.kahf.title}
                    </p>
                    {surah.bismillah && (
                      <p dir="rtl" lang="ar" className="mushaf-body mt-1 text-center text-[26px] leading-[2.2]">
                        {surah.bismillah}
                      </p>
                    )}
                    <p dir="rtl" lang="ar" aria-hidden className="mushaf-rule mt-1 text-center text-sm tracking-[0.5em]">
                      ❖ ❖ ❖
                    </p>
                  </div>
                )}
                <p dir="rtl" lang="ar" className="mushaf-body">
                  {page.verses.map((v) => (
                    <span key={v.number} dir="auto">
                      {v.text}{" "}
                      <span className="ayah-mark" style={{ unicodeBidi: "isolate" }}>
                        {num(v.number)}
                      </span>{" "}
                    </span>
                  ))}
                </p>
                {page.page != null && (
                  <p className="mushaf-page-foot mt-6 text-center text-[11px] tabular-nums">
                    {num(page.page)}
                  </p>
                )}
              </section>
            ))}
            <p className="text-center text-[11px] text-muted-foreground">
              {stale ? t.kahf.offlineNote : t.kahf.sourceNote}
            </p>
          </div>
        </>
      )}

      {showTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label={t.kahf.backToTop}
          title={t.kahf.backToTop}
          className="fixed bottom-24 end-4 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xl transition-opacity hover:opacity-90 md:bottom-8 md:end-8"
        >
          <ArrowUp size={20} />
        </button>
      )}
    </div>
  );
}
