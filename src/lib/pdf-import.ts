/** Client-side PDF structure extraction (pdf.js, no server, no new UI deps). */

export interface PdfChapter {
  title: string;
  page: number;
  depth: number;
}

export interface PdfStructure {
  title: string;
  pages: number;
  chapters: PdfChapter[];
}

interface OutlineItem {
  title: string;
  dest?: unknown;
  items?: OutlineItem[];
}

// pdf.js is browser-only; loaded lazily so SSR/prerender never touches it.
async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  const worker = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  if (pdfjs.GlobalWorkerOptions.workerSrc !== worker) {
    pdfjs.GlobalWorkerOptions.workerSrc = worker;
  }
  return pdfjs;
}

/**
 * Extract title, page count and chapter outline. Returns an empty chapters
 * array when the document has no usable outline (e.g. scanned PDFs) —
 * callers fall back to manual page ranges and say so honestly.
 */
export async function extractPdfStructure(file: File | Blob): Promise<PdfStructure> {
  const pdfjs = await loadPdfjs();
  const buf = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: buf.slice(0) }).promise;
  try {
    const pages = pdf.numPages;
    let title = "";
    try {
      const meta = await pdf.getMetadata();
      const info = meta?.info as Record<string, unknown> | undefined;
      if (info && typeof info.Title === "string") title = info.Title.trim();
    } catch {
      // metadata is best-effort
    }
    const chapters: PdfChapter[] = [];
    try {
      const outline = (await pdf.getOutline()) as OutlineItem[] | null;
      if (outline) {
        const walk = async (items: OutlineItem[], depth: number) => {
          for (const item of items.slice(0, 300)) {
            let page = 0;
            try {
              if (item.dest) {
                const dest = await pdf.getDestination(item.dest as string);
                if (dest?.[0]) {
                  const idx = await pdf.getPageIndex(dest[0]);
                  page = idx + 1;
                }
              }
            } catch {
              // unresolved destination — keep the title, page 0
            }
            chapters.push({ title: item.title?.trim() || "Section", page, depth: Math.min(depth, 2) });
            if (item.items?.length) await walk(item.items, depth + 1);
            if (chapters.length >= 500) return;
          }
        };
        await walk(outline, 0);
      }
    } catch {
      // outline is best-effort
    }
    return { title, pages, chapters };
  } finally {
    try {
      await pdf.destroy();
    } catch {
      // ignore
    }
  }
}
