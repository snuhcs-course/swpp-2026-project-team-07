// OpenAI Codex, 2026-11-02: asset/renderer fixtures; see docs/ai-collaboration/README.md#prompt-logs.
// Asset and Android renderer boundaries only; catalog/filesystem/SQLite stay real.
import * as fs from 'node:fs/promises';
import { documentDirectory } from './pdf-node-storage.mjs';

export const demoNative = { assetDownloads: 0, renders: 0, failRender: false, pageCount: 7 };
export const Asset = { fromModule() { return { async downloadAsync() {
  demoNative.assetDownloads++;
  return { localUri: new URL('../../assets/demo/Seoul.pdf', import.meta.url).href };
} }; } };
export default { async generate(_uri, page) {
  // Like Android: a page past the end is rejected with INVALID_PAGE.
  if (page >= demoNative.pageCount) throw Object.assign(Error(`file has ${demoNative.pageCount} pages`), { code: 'INVALID_PAGE' });
  const uri = new URL(`synthetic-probe-${page}.jpg`, documentDirectory).href;
  await fs.writeFile(new URL(uri), 'Synthetic probe');
  return { uri, width: 32, height: 18 };
}, async generateAllPages() {
  demoNative.renders++;
  if (demoNative.failRender) throw Error('Synthetic Android renderer failure');
  const pages = [];
  for (let index = 0; index < demoNative.pageCount; index++) {
    const uri = new URL(`synthetic-render-${demoNative.renders}-${index}.jpg`, documentDirectory).href;
    await fs.writeFile(new URL(uri), `Synthetic thumbnail ${index}`);
    pages.push({ uri, width: 1280, height: 720 });
  }
  return pages;
} };
