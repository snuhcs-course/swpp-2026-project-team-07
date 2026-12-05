// AI-assisted demo access migration, OpenAI Codex, November 1, 2026.
import { ACCESS_CONFIG_VALID, API_URL, DEMO_CODE_REQUIRED, STORE_MODE } from './apiConfig';
import { createDemoAccess } from './demoAccess';
import { createStoreAccess, StorePreflightError } from './storeAccess';
import { readCoachingJson } from './storeBudget';
import { apiTiming, telemetryClock, withdrawDiagnostics } from './telemetry';

const secure = {
  read: async (key: string) => (await import('expo-secure-store')).getItemAsync(key),
  write: async (key: string, value: string) => (await import('expo-secure-store')).setItemAsync(key, value),
  remove: async (key: string) => (await import('expo-secure-store')).deleteItemAsync(key),
};
export const demoAccess = createDemoAccess(API_URL, DEMO_CODE_REQUIRED, secure);

// Expo's native fetch enforces redirect:error; React Native's global XHR fetch does not.
const nativeFetch: typeof globalThis.fetch = async (input, init) => {
  const { fetch } = await import('expo/fetch');
  return fetch(input, init);
};
let storeRequest: ReturnType<typeof createStoreAccess> | undefined;
async function request(input: Parameters<typeof globalThis.fetch>[0] | URL, init: RequestInit | undefined, native: boolean) {
  if (!ACCESS_CONFIG_VALID) throw new StorePreflightError('The secure server address could not be verified.');
  if (STORE_MODE) {
    const { storePrivacy } = await import('./storePrivacy');
    storeRequest ??= createStoreAccess(secure, storePrivacy);
    const response = await storeRequest(input, init, nativeFetch);
    if (!response.ok && response.headers.get('content-type')?.includes('application/json'))
      await readCoachingJson(response.clone()).catch(() => {});
    return response;
  }
  return demoAccess.request(input, init, native || DEMO_CODE_REQUIRED ? nativeFetch : globalThis.fetch);
}
// Beta telemetry: time each request as the app sees it (route template and status class only).
async function timed(input: Parameters<typeof globalThis.fetch>[0] | URL, init: RequestInit | undefined, native: boolean) {
  const started = telemetryClock();
  const target = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  try {
    const response = await request(input, init, native);
    apiTiming(target, response.status, telemetryClock() - started);
    return response;
  } catch (error) {
    // Preflight refusals (no consent, cancelled) never reached the network and are not timed.
    if (!(error instanceof StorePreflightError)) apiTiming(target, 'network', telemetryClock() - started);
    throw error;
  }
}
export const backendFetch: typeof globalThis.fetch = (input, init) => timed(input, init, false);
export const backendExpoFetch: typeof globalThis.fetch = (input, init) => timed(input, init, true);
/**
 * Delete this installation's server data and clear upload consent; Home then asks for consent again.
 * Diagnostics stop first; the server also asks Google Analytics to delete this phone's analytics ID.
 */
export async function withdrawUploadConsent() {
  const { storePrivacy } = await import('./storePrivacy');
  storeRequest ??= createStoreAccess(secure, storePrivacy);
  const analyticsInstance = await withdrawDiagnostics().catch(() => null);
  await storeRequest.withdraw(nativeFetch, analyticsInstance);
}
export const enterDemoCode = (code: string) => demoAccess.verifyCode(code, nativeFetch);
