/** Custom session backdrop storage (separate key — images never enter AppState JSON). */

export const CUSTOM_BG_KEY = "deema-session-bg";
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_DIM = 1600;

export async function fileToBackdrop(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("not-image");
  if (file.size > MAX_BYTES) throw new Error("too-big");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_DIM / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no-canvas");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}

export function saveCustomBackdrop(dataUrl: string): boolean {
  try {
    window.localStorage.setItem(CUSTOM_BG_KEY, dataUrl);
    return true;
  } catch {
    return false;
  }
}

export function loadCustomBackdrop(): string | null {
  try {
    return window.localStorage.getItem(CUSTOM_BG_KEY);
  } catch {
    return null;
  }
}

export function clearCustomBackdrop(): void {
  try {
    window.localStorage.removeItem(CUSTOM_BG_KEY);
  } catch {
    // ignore
  }
}
