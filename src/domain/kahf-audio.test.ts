import { describe, expect, it } from "vitest";
import {
  KAHF_RECITERS,
  reciterById,
  trackList,
  verseAudioUrl,
  type KahfReciter,
} from "./kahf-audio";
import type { KahfVerse } from "./kahf";

const verses: KahfVerse[] = [
  { number: 1, text: "a", page: 293, global: 2141 },
  { number: 2, text: "b", page: 293, global: 2142 },
];

describe("kahf audio", () => {
  it("lists the five requested reciters in order", () => {
    expect(KAHF_RECITERS.map((r) => r.id)).toEqual([
      "minshawi",
      "husary",
      "alafasy",
      "ajamy",
      "sobhi",
    ]);
  });

  it("falls back to the first reciter for unknown ids", () => {
    expect(reciterById("nope").id).toBe("minshawi");
  });

  it("builds CDN verse urls", () => {
    expect(verseAudioUrl("ar.husary", 2141)).toBe(
      "https://cdn.islamic.network/quran/audio/128/ar.husary/2141.mp3",
    );
  });

  it("builds a verse playlist in surah order", () => {
    const reciter = reciterById("husary");
    expect(trackList(reciter, verses)).toEqual([
      { verse: 1, url: verseAudioUrl("ar.husary", 2141) },
      { verse: 2, url: verseAudioUrl("ar.husary", 2142) },
    ]);
  });

  it("refuses a partial playlist when globals are missing (stale cache)", () => {
    const reciter = reciterById("husary");
    const stale: KahfVerse[] = [{ number: 1, text: "a", page: 293, global: null }];
    expect(trackList(reciter, stale)).toBeNull();
    expect(trackList(reciter, [])).toBeNull();
  });

  it("serves Islam Sobhi as a single full-surah stream", () => {
    const sobhi: KahfReciter = reciterById("sobhi");
    expect(sobhi.mode).toBe("surah");
    const tracks = trackList(sobhi, verses);
    expect(tracks).toHaveLength(1);
    expect(tracks![0]!.url).toContain("islam-sobhi");
  });
});
