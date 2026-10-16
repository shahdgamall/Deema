"use client";

import "@fontsource/amiri-quran";
import "@fontsource/scheherazade-new";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUp,
  Check,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { todayKey } from "@/domain/dates";
import { KAHF_HABIT_ID, groupVersesByPage, kahfCacheKey, parseKahfPayload, type KahfSurah } from "@/domain/kahf";
import { KAHF_RECITERS, kahfReciterKey, reciterById, trackList } from "@/domain/kahf-audio";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { DeemaLoader } from "@/components/ui/deema-loader";
import { cn } from "@/lib/utils";

const ENDPOINT = "https://api.alquran.cloud/v1/surah/18/quran-uthmani";

function loadCached(): KahfSurah | null {
  try {
    const raw = window.localStorage.getItem(kahfCacheKey());
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<KahfSurah>;
    if (!data || !Array.isArray(data.verses) || data.verses.length === 0) return null;
    return {
      bismillah: typeof data.bismillah === "string" ? data.bismillah : null,
      verses: data.verses
        .filter((v) => typeof v?.number === "number" && typeof v?.text === "string")
        .map((v) => ({
          number: v.number,
          text: v.text,
          page: typeof v.page === "number" ? v.page : null,
          global: typeof v.global === "number" ? v.global : null,
        })),
    };
  } catch {
    return null;
  }
}

function loadReciter(): string {
  try {
    const v = window.localStorage.getItem(kahfReciterKey());
    if (v && KAHF_RECITERS.some((r) => r.id === v)) return v;
  } catch {
    // storage blocked — fall through to default
  }
  return KAHF_RECITERS[0]!.id;
}

type Phase = "loading" | "error" | "ready";

/**
 * Mushaf reader with a reciter player: one audio element walks a
 * verse-by-verse playlist (or a full-surah stream for Sobhi), and every
 * ayah offers "play from here" on hover.
 */
export default function KahfPage() {
  const { habits, completions, toggleHabitDate } = useApp();
  const { t, num } = useT();
  const today = todayKey();

  const habit = habits.find((h) => (h.readerKind === "kahf" || h.id === KAHF_HABIT_ID) && h.status === "active")
    ?? habits.find((h) => h.readerKind === "kahf" || h.id === KAHF_HABIT_ID);

  const [phase, setPhase] = useState<Phase>("loading");
  const [surah, setSurah] = useState<KahfSurah | null>(null);
  const [showTop, setShowTop] = useState(false);
  // Like quran.com's reader: never paint Uthmani text before its webfont
  // is confirmed loaded — fallback-face shaping is exactly the class of
  // glitch that reads as "wrong diacritics". Loader covers the wait.
  const [fontReady, setFontReady] = useState(false);

  // Reciter player state: currentVerse is the loaded position (null = idle),
  // playback itself lives on the audio element.
  const [reciterId, setReciterId] = useState<string>(() =>
    typeof window === "undefined" ? KAHF_RECITERS[0]!.id : loadReciter(),
  );
  const [currentVerse, setCurrentVerse] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const reciter = reciterById(reciterId);
  const tracks = useMemo(
    () => (surah ? trackList(reciter, surah.verses) : null),
    [reciter, surah],
  );
  const total = surah?.verses.length ?? 0;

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
        setPhase("ready");
      })
      .catch(() => {
        if (cancelled) return;
        const cached = loadCached();
        if (cached) {
          setSurah(cached);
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

  const playUrl = (url: string, verse: number) => {
    const el = audioRef.current;
    if (!el) return;
    setAudioError(false);
    setCurrentVerse(verse);
    el.src = url;
    void el.play().catch(() => setAudioError(true));
  };

  const playFrom = (verse: number) => {
    if (reciter.mode === "surah") {
      if (reciter.streamUrl) playUrl(reciter.streamUrl, 1);
      return;
    }
    const track = tracks?.find((x) => x.verse === verse);
    if (!track) {
      setAudioError(true);
      return;
    }
    playUrl(track.url, verse);
  };

  const toggle = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      return;
    }
    if (currentVerse != null && el.src) {
      void el.play().catch(() => setAudioError(true));
      return;
    }
    playFrom(1);
  };

  const restart = () => {
    playFrom(1);
  };

  const step = (d: 1 | -1) => {
    if (reciter.mode !== "verse" || !tracks || tracks.length === 0) return;
    const first = tracks[0]!.verse;
    const last = tracks[tracks.length - 1]!.verse;
    if (currentVerse == null) {
      playFrom(d > 0 ? first : last);
      return;
    }
    const next = Math.min(last, Math.max(first, currentVerse + d));
    if (next !== currentVerse) playFrom(next);
  };

  const changeReciter = (id: string) => {
    const next = reciterById(id);
    setReciterId(next.id);
    try {
      window.localStorage.setItem(kahfReciterKey(), next.id);
    } catch {
      // storage blocked — selection still works for this visit
    }
    // Keep the listening position across reciters when already started.
    if (currentVerse != null && surah) {
      if (next.mode === "surah") {
        if (next.streamUrl) playUrl(next.streamUrl, 1);
      } else {
        const track = trackList(next, surah.verses)?.find((x) => x.verse === currentVerse);
        if (track) playUrl(track.url, currentVerse);
        else {
          audioRef.current?.pause();
          setCurrentVerse(null);
        }
      }
    }
  };

  const onEnded = () => {
    if (reciter.mode === "verse" && currentVerse != null && currentVerse < total) {
      playFrom(currentVerse + 1);
    } else {
      setCurrentVerse(null);
    }
  };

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

          <div className="sticky top-2 z-30 rounded-2xl border bg-card/95 p-3 shadow-md backdrop-blur">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="kahf-reciter" className="text-xs font-bold text-muted-foreground">
                {t.kahf.reciter}
              </label>
              <select
                id="kahf-reciter"
                value={reciter.id}
                onChange={(e) => changeReciter(e.target.value)}
                className="rounded-lg border border-input bg-background px-2 py-1.5 text-sm font-medium"
              >
                {KAHF_RECITERS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.arName}
                  </option>
                ))}
              </select>
              <div className="ms-auto flex items-center gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => step(-1)}
                  disabled={reciter.mode !== "verse" || tracks == null}
                  aria-label={t.kahf.prevAyah}
                  title={t.kahf.prevAyah}
                >
                  <SkipBack size={18} />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={restart}
                  disabled={reciter.mode !== "verse" ? false : tracks == null}
                  aria-label={t.kahf.restart}
                  title={t.kahf.restart}
                >
                  <RotateCcw size={18} />
                </Button>
                <Button
                  size="icon"
                  variant="accent"
                  onClick={toggle}
                  aria-label={playing ? t.kahf.pause : t.kahf.play}
                  title={playing ? t.kahf.pause : t.kahf.play}
                >
                  {playing ? <Pause size={18} /> : <Play size={18} />}
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => step(1)}
                  disabled={reciter.mode !== "verse" || tracks == null}
                  aria-label={t.kahf.nextAyah}
                  title={t.kahf.nextAyah}
                >
                  <SkipForward size={18} />
                </Button>
              </div>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span className="tabular-nums">
                {reciter.mode === "verse" && currentVerse != null
                  ? `${num(currentVerse)} / ${num(total)}`
                  : reciter.arName}
              </span>
              {audioError && <span className="text-destructive">{t.kahf.audioError}</span>}
            </div>
            {reciter.mode === "surah" && (
              <p className="mt-1 text-[11px] text-muted-foreground">{t.kahf.streamNote}</p>
            )}
            <audio
              ref={audioRef}
              preload="none"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onError={() => {
                setPlaying(false);
                setAudioError(true);
              }}
              onEnded={onEnded}
              className="hidden"
            />
          </div>

          <div className="flex flex-col gap-6">
            {groupVersesByPage(surah.verses).map((page, i) => (
              <section key={page.page ?? `unpaged-${i}`} aria-label={page.page != null ? `Page ${page.page}` : undefined} className="mushaf-sheet rounded-xl px-5 py-8 sm:px-8">
                {i === 0 && surah.bismillah && (
                  <div className="mb-4">
                    <p dir="rtl" lang="ar" className="mushaf-body mt-1 text-center text-[26px] leading-[2.2]">
                      {surah.bismillah}
                    </p>
                    <p dir="rtl" lang="ar" aria-hidden className="mushaf-rule mt-1 text-center text-sm tracking-[0.5em]">
                      ❖ ❖ ❖
                    </p>
                  </div>
                )}
                <p dir="rtl" lang="ar" className="mushaf-body">
                  {page.verses.map((v) => (
                    <span
                      key={v.number}
                      dir="auto"
                      className={cn(
                        "group/ayah rounded",
                        v.number === currentVerse && reciter.mode === "verse" && "bg-accent/50",
                      )}
                    >
                      {v.text}{" "}
                      <span className="ayah-mark" style={{ unicodeBidi: "isolate" }}>
                        {num(v.number)}
                      </span>{" "}
                      {reciter.mode === "verse" && tracks != null && (
                        <button
                          onClick={() => playFrom(v.number)}
                          aria-label={`${t.kahf.playFromHere} ${num(v.number)}`}
                          title={t.kahf.playFromHere}
                          className="mx-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-secondary align-middle text-secondary-foreground opacity-0 transition-opacity hover:bg-primary hover:text-primary-foreground focus-visible:opacity-100 group-hover/ayah:opacity-100"
                        >
                          <Play size={12} />
                        </button>
                      )}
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
