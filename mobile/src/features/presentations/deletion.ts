// Claude (Anthropic), 2026-12-12, prompted by Injoon (US-11, AC-11a to AC-11c): delete a presentation with everything
// saved about it, on the server first and then on this phone. A deletion is recorded before it starts and cleared only
// when every step has finished, so an interrupted or failed deletion is reported again with Retry and the app never
// claims data was removed when it was not.
import * as FS from 'expo-file-system';
import { API_URL } from '../../services/api';
import { backendFetch } from '../../services/backendFetch';
import { listStored, readStored, removeStored, storedKeysContaining, writeStored } from '../../services/storage';
import { onlineAllowed } from '../../services/storePrivacy';
import { pdfService } from '../pdf/service';
import { readCapture } from '../recording/incrementalState';
import { savedAttempts, type SavedAttempt } from '../recording/storage';
import { normalizeApi } from '../transcription/analysisStorage';
import { forgetPresentation } from './store';

export type DeckDeletion = { deckId: string; title: string; startedAt: string; error?: string };
const PENDING = 'deck-deletion:v1:';
const pendingKey = (deckId: string) => PENDING + deckId;

export class DeletionIncomplete extends Error {}

/** Deletions that started and have not finished, oldest first. */
export function pendingDeletions(): DeckDeletion[] {
  return listStored<DeckDeletion>(PENDING).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}

/** The saved rehearsals that deleting this presentation also deletes, newest first (for the confirmation). */
export function rehearsalsOf(deckId: string): SavedAttempt[] { return savedAttempts(deckId); }

type Deps = { fetch: typeof globalThis.fetch; api: string; online: () => boolean; deleteFile: (uri: string) => Promise<void>;
  removePdf: (id: string) => Promise<void>; pagesDir: (id: string) => string };
const defaults = (): Deps => ({
  fetch: backendFetch, api: API_URL, online: onlineAllowed,
  deleteFile: async uri => {
    // A path ending in "/" is a folder (the rendered slide pages); anything else is one file.
    const entry = uri.endsWith('/') ? new FS.Directory(uri) : new FS.File(uri);
    if (entry.exists) entry.delete();
  },
  removePdf: id => pdfService.removePdf(id),
  // Same folder the importer renders slide pages into.
  pagesDir: id => new FS.Directory(FS.Paths.document, 'outloud-slides', id).uri.replace(/\/?$/, '/'),
});

async function deleteOnServer(path: string, deps: Deps) {
  let response: Response;
  try {
    response = await deps.fetch(`${normalizeApi(deps.api)}/${path}`, { method: 'DELETE' });
  } catch {
    throw new DeletionIncomplete('The server could not be reached.');
  }
  // 404: never uploaded, or already deleted by an earlier try.
  if (response.status !== 204 && response.status !== 404) throw new DeletionIncomplete('The server could not delete it yet.');
}

function attemptFiles(attempt: SavedAttempt) {
  const capture = readCapture(attempt.id);
  return [attempt.recording.audio_uri, capture?.manifest.full_uri, capture?.manifest.manifest_uri,
    ...(capture?.manifest.segments.map(segment => segment.uri) ?? [])]
    .filter((uri): uri is string => typeof uri === 'string' && uri.startsWith('file://'));
}

/** Delete a presentation, its rehearsals' audio and every result derived from them. Throws DeletionIncomplete. */
export async function deletePresentation(deck: { id: string; title: string }, overrides: Partial<Deps> = {}) {
  const deps = { ...defaults(), ...overrides };
  const pending: DeckDeletion = readStored<DeckDeletion>(pendingKey(deck.id))
    ?? { deckId: deck.id, title: deck.title, startedAt: new Date().toISOString() };
  writeStored(pendingKey(deck.id), { ...pending, error: undefined });
  const fail = (error: unknown): never => {
    const message = error instanceof Error ? error.message : 'Deletion could not finish.';
    writeStored(pendingKey(deck.id), { ...pending, error: message });
    throw error instanceof DeletionIncomplete ? error : new DeletionIncomplete(message);
  };
  const attempts = savedAttempts(deck.id);
  const serverDeck = readStored<string>(`server-deck:${normalizeApi(deps.api)}:${deck.id}`);
  const onServer = !!serverDeck || attempts.some(a => a.server_url || a.result || readCapture(a.id));
  // 1. The server copy, while everything is still on the phone to retry with.
  if (onServer) {
    if (!deps.online()) fail(new DeletionIncomplete('Uploads are turned off, so the server copy cannot be deleted.'));
    try {
      for (const attempt of attempts) await deleteOnServer(`attempts/${attempt.id}/`, deps);
      if (serverDeck) await deleteOnServer(`decks/${serverDeck}/`, deps);
    } catch (error) { fail(error); }
  }
  // 2. This phone: recordings, then every record that names them or the presentation.
  try {
    for (const attempt of attempts) {
      for (const uri of attemptFiles(attempt)) await deps.deleteFile(uri);
      for (const key of storedKeysContaining(attempt.id)) removeStored(key);
    }
    if (serverDeck) for (const key of storedKeysContaining(serverDeck)) removeStored(key);
    await deps.removePdf(deck.id);
    await deps.deleteFile(deps.pagesDir(deck.id));
    for (const key of storedKeysContaining(deck.id)) if (key !== pendingKey(deck.id)) removeStored(key);
    forgetPresentation(deck.id);
  } catch (error) { fail(error); }
  removeStored(pendingKey(deck.id));
}

/** Discard a take that was just recorded (AC-02d, after the second confirmation): its audio and records leave this
 * phone; live-feedback segments it already uploaded are deleted on the server where it can be reached. */
export async function discardAttempt(attemptId: string, overrides: Partial<Deps> = {}) {
  const deps = { ...defaults(), ...overrides };
  const attempt = savedAttempts().find(a => a.id === attemptId);
  const uploaded = !!readCapture(attemptId);
  if (attempt) for (const uri of attemptFiles(attempt)) await deps.deleteFile(uri).catch(() => undefined);
  for (const key of storedKeysContaining(attemptId)) removeStored(key);
  if (uploaded && deps.online()) await deleteOnServer(`attempts/${attemptId}/`, deps).catch(() => undefined);
}
