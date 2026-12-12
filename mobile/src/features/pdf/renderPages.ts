// OpenAI Codex, 2026-11-02: extracted existing page renderer; see docs/ai-collaboration/README.md#prompt-logs.
import * as FileSystem from 'expo-file-system/legacy';
import PdfThumbnail from 'react-native-pdf-thumbnail';
import type { PageImage } from '../presentations/store';

/** Keep Android-rendered page images in documents; Android may clear thumbnail caches. */
export async function renderPages(pdf: { id: string; uri: string }): Promise<PageImage[]> {
  const rendered = await PdfThumbnail.generateAllPages(pdf.uri, { quality: 85, maxWidth: 1280, maxHeight: 1280 });
  if (!FileSystem.documentDirectory) throw new Error('Local storage is unavailable on this device.');
  const dir = `${FileSystem.documentDirectory}outloud-slides/${pdf.id}/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => undefined);
  const out: PageImage[] = [];
  for (let i = 0; i < rendered.length; i++) {
    const to = `${dir}${i}-${Date.now()}.jpg`;
    await FileSystem.copyAsync({ from: rendered[i].uri, to });
    FileSystem.deleteAsync(rendered[i].uri, { idempotent: true }).catch(() => undefined);
    out.push({ uri: to, w: rendered[i].width, h: rendered[i].height });
  }
  return out;
}

// Build 102 (John, 2026-12-12): the store server accepts at most 100 pages, so a longer deck is refused at import,
// not after slides were rendered and the upload failed.
export const PUBLIC_MAX_PAGES = 100;
export const TOO_MANY_PAGES = 'OutLoud accepts PDFs up to 100 pages. Split this deck and import each part.';
/** True when the PDF has more than `limit` pages. Asks for page `limit` (0-based), which renders one page at most. */
export async function hasMoreThan(uri: string, limit: number): Promise<boolean> {
  try {
    const extra = await PdfThumbnail.generate(uri, limit, { quality: 10, maxWidth: 32, maxHeight: 32 });
    FileSystem.deleteAsync(extra.uri, { idempotent: true }).catch(() => undefined);
    return true;
  } catch {
    // INVALID_PAGE: the deck is within the limit. Any other failure is reported by the full render that follows.
    return false;
  }
}
