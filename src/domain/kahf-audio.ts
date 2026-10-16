import type { KahfVerse } from "./kahf";

export type KahfReciterMode = "verse" | "surah";

export interface KahfReciter {
  id: string;
  /** Arabic display name. */
  arName: string;
  /** Verse-by-verse playlist vs single full-surah stream. */
  mode: KahfReciterMode;
  /** alquran.cloud audio edition (verse mode only). */
  edition?: string;
  /** Full-surah MP3 (surah mode only). */
  streamUrl?: string;
}

/**
 * Reciters, in the user's requested order. The first four serve
 * verse-by-verse MP3s from the Islamic Network CDN (verified HTTP 200);
 * Islam Sobhi is only published as full-surah audio (mp3quran), so his
 * player is a single stream without per-ayah seeking.
 */
export const KAHF_RECITERS: KahfReciter[] = [
  { id: "minshawi", arName: "محمد صديق المنشاوي", mode: "verse", edition: "ar.minshawi" },
  { id: "husary", arName: "محمود خليل الحصري", mode: "verse", edition: "ar.husary" },
  { id: "alafasy", arName: "مشاري راشد العفاسي", mode: "verse", edition: "ar.alafasy" },
  { id: "ajamy", arName: "أحمد بن علي العجمي", mode: "verse", edition: "ar.ahmedajamy" },
  {
    id: "sobhi",
    arName: "إسلام صبحي",
    mode: "surah",
    streamUrl: "https://cdn.mp3quran.net/audio/islam-sobhi/r1/018.mp3",
  },
];

export function reciterById(id: string): KahfReciter {
  return KAHF_RECITERS.find((r) => r.id === id) ?? KAHF_RECITERS[0]!;
}

/** Verse-by-verse MP3 for one global ayah number (128kbps CDN). */
export function verseAudioUrl(edition: string, globalAyah: number): string {
  return `https://cdn.islamic.network/quran/audio/128/${edition}/${globalAyah}.mp3`;
}

export interface KahfTrack {
  /** Number inside the surah (1–110). */
  verse: number;
  url: string;
}

/**
 * Ordered playlist for a reciter. Verse mode needs every verse's global
 * number (old cached payloads predate it) — returns null so the caller
 * can fall back to refetching instead of playing a partial surah.
 */
export function trackList(reciter: KahfReciter, verses: KahfVerse[]): KahfTrack[] | null {
  if (reciter.mode === "surah") {
    return verses.length > 0 && reciter.streamUrl
      ? [{ verse: 1, url: reciter.streamUrl }]
      : null;
  }
  if (!reciter.edition || verses.length === 0) return null;
  const tracks: KahfTrack[] = [];
  for (const v of verses) {
    if (typeof v.global !== "number") return null;
    tracks.push({ verse: v.number, url: verseAudioUrl(reciter.edition, v.global) });
  }
  return tracks;
}

/** localStorage key for the last chosen reciter. */
export function kahfReciterKey(): string {
  return "deema-kahf-reciter";
}
