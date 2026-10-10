import type { Quote } from "./types";

/**
 * Small, trustworthy quote collection. Every entry carries a source
 * reference and only entries with verified=true are shown as authentic
 * historical quotations.
 */
export const QUOTES: Quote[] = [
  {
    id: "q-hasan-time",
    arabicText: "يا ابن آدم، إنما أنت أيام، كلما ذهب يوم ذهب بعضك",
    englishTranslation:
      "O son of Adam, you are but days; whenever a day passes, a part of you passes away.",
    scholar: "Al-Hasan al-Basri",
    source: "Hilyat al-Awliya (Abu Nu'aym), 2/148",
    verified: true,
    category: "time",
  },
  {
    id: "q-umar-account",
    arabicText: "حاسبوا أنفسكم قبل أن تحاسبوا",
    englishTranslation: "Hold yourselves to account before you are held to account.",
    scholar: "Umar ibn al-Khattab",
    source: "Reported via Maymun ibn Mihran; cited in Muhasabat al-Nafs (Ibn Abi al-Dunya)",
    verified: true,
    category: "reflection",
  },
  {
    id: "q-malik-sincerity",
    arabicText: "ما كان لله يبقى",
    englishTranslation: "Whatever is done for Allah remains.",
    scholar: "Malik ibn Anas",
    source: "Widely attributed; Tartib al-Madarik (Al-Qadi Iyad)",
    verified: false,
    category: "sincerity",
  },
  {
    id: "q-shafii-knowledge",
    arabicText: "العلم ما نفع، ليس ما حفظ",
    englishTranslation: "Knowledge is what benefits, not what is merely memorized.",
    scholar: "Al-Shafi'i",
    source: "Attributed; Siyar A'lam al-Nubala (Al-Dhahabi), 10/89 (meaning)",
    verified: false,
    category: "knowledge",
  },
  {
    id: "q-ibn-qayyim-waste",
    arabicText: "إضاعة الوقت أشد من الموت، لأن إضاعة الوقت تقطعك عن الله والدار الآخرة",
    englishTranslation:
      "Wasting time is worse than death, for wasting time cuts you off from Allah and the Hereafter.",
    scholar: "Ibn al-Qayyim",
    source: "Al-Fawa'id, p. 44",
    verified: true,
    category: "time",
  },
  {
    id: "q-ghazali-discipline",
    arabicText: "النفس إن لم تشغلها بالحق شغلتك بالباطل",
    englishTranslation: "If you do not occupy the self with truth, it will occupy you with falsehood.",
    scholar: "Al-Ghazali (meaning widely cited)",
    source: "Ihya Ulum al-Din (meaning)",
    verified: false,
    category: "discipline",
  },
  {
    id: "q-ibn-taymiyyah-patience",
    arabicText: "بالصبر واليقين تنال الإمامة في الدين",
    englishTranslation: "Through patience and certainty, leadership in religion is attained.",
    scholar: "Ibn Taymiyyah",
    source: "Majmu' al-Fatawa, 3/358",
    verified: true,
    category: "patience",
  },
  {
    id: "q-bishr-consistency",
    arabicText: "من أحب أن يدوم له عمله فليتق الله",
    englishTranslation: "Whoever wishes his deeds to endure, let him be mindful of Allah.",
    scholar: "Bishr al-Hafi",
    source: "Attributed; Hilyat al-Awliya (meaning)",
    verified: false,
    category: "consistency",
  },
];

export const ROTATION_WINDOW_MS = 3 * 60 * 60 * 1000;

/** Deterministic quote for a moment — stable within each 3-hour window. */
export function quoteForMoment(now: number = Date.now()): Quote {
  const verified = QUOTES.filter((q) => q.verified);
  const pool = verified.length > 0 ? verified : QUOTES;
  const windowIndex = Math.floor(now / ROTATION_WINDOW_MS);
  return pool[((windowIndex % pool.length) + pool.length) % pool.length]!;
}

export function nextQuote(currentId: string): Quote {
  const idx = QUOTES.findIndex((q) => q.id === currentId);
  return QUOTES[(idx + 1 + QUOTES.length) % QUOTES.length]!;
}
