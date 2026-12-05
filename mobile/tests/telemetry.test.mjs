// Beta telemetry: opt-in gating, allowlisted parameters, one finish per attempt, withdrawal.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { resolve, load } from './helpers/demo-access-native-loader.mjs';

registerHooks({ resolve, load });
const { STORE_API: api } = await import('../src/services/storeEndpoint.ts');
process.env.EXPO_PUBLIC_ACCESS_MODE = 'store';
process.env.EXPO_PUBLIC_API_URL = api;
delete process.env.EXPO_PUBLIC_REQUIRE_DEMO_CODE;
const t = await import('../src/services/telemetry.ts');
const { createStoreAccess } = await import('../src/services/storeAccess.ts');

function fakeSdk() {
  const calls = [];
  return {
    calls,
    events: () => calls.filter(c => c[0] === 'log').map(c => [c[1], c[2]]),
    sdk: {
      setCollection: async on => { calls.push(['collection', on]); },
      log: async (name, params) => { calls.push(['log', name, params]); },
      forget: async () => { calls.push(['forget']); },
      instanceId: async () => 'abc123DEF456',
    },
  };
}
const settle = () => new Promise(r => setImmediate(r));
let clock = 1000;
async function setup(rand) {
  const f = fakeSdk();
  t.__setTelemetryForTests(f.sdk, () => clock, rand);
  await t.setDiagnostics(false);
  f.calls.length = 0;
  return f;
}

test('nothing is recorded or sent before the tester opts in', async () => {
  const f = await setup();
  assert.equal(t.diagnosticsEnabled(), false);
  assert.equal(t.taskStart('pdf_import'), null);
  t.featureUsed('qa_open');
  t.apiTiming(api + '/decks/', 200, 120);
  await settle();
  assert.deepEqual(f.events(), []);
});

test('opting in enables collection; one start and one finish per attempt with elapsed time', async () => {
  const f = await setup();
  await t.setDiagnostics(true);
  assert.deepEqual(f.calls[0], ['collection', true]);
  clock = 1000;
  const id = t.taskStart('rehearsal_save');
  clock = 4500;
  t.taskFinish(id, 'success');
  t.taskFinish(id, 'success');
  await settle();
  assert.deepEqual(f.events(), [
    ['beta_task_started', { task: 'rehearsal_save' }],
    ['beta_task_finished', { task: 'rehearsal_save', outcome: 'success', elapsed_ms: 3500 }],
  ]);
});

test('keyed attempts survive remounts and polling, and the key is never sent', async () => {
  const f = await setup();
  await t.setDiagnostics(true);
  const key = '2f0c9a1e-1111-4222-8333-444455556666';
  t.taskStart('feedback_view', key);
  t.taskStart('feedback_view', key);
  t.taskFinishKey('feedback_view', key, 'failed', 'server_error');
  t.taskFinishKey('feedback_view', key, 'success');
  await settle();
  const events = f.events();
  assert.equal(events.length, 2);
  assert.deepEqual(events[1][1], { task: 'feedback_view', outcome: 'failed', elapsed_ms: 0, reason: 'server_error' });
  assert.doesNotMatch(JSON.stringify(events), /2f0c9a1e/);
});

test('free text, unknown features and unknown reasons are rejected or coerced', async () => {
  const f = await setup();
  await t.setDiagnostics(true);
  t.featureUsed('my slides about salaries');
  const id = t.taskStart('qa_answer');
  t.taskFinish(id, 'failed', 'user typed this');
  assert.equal(t.reasonOf(new Error('Network request failed')), 'offline');
  assert.equal(t.reasonOf(new Error('Upload of Q3 budget.pdf rejected')), 'unknown');
  await settle();
  assert.deepEqual(f.events().map(e => e[0]), ['beta_task_started', 'beta_task_finished']);
  assert.equal(f.events()[1][1].reason, 'unknown');
});

test('API timing sends a route template without identifiers and samples media reads', async () => {
  const f = await setup(() => 0.5);
  await t.setDiagnostics(true);
  t.apiTiming(api + '/attempts/2f0c9a1e-1111-4222-8333-444455556666/feedback-v3/?x=1', 201, 812.4);
  t.apiTiming(api + '/decks/42/slides/', 'network', 30);
  t.apiTiming(new URL('/store/media/i/7/recordings/a.m4a', api).href, 200, 50);
  await settle();
  const sent = f.events().map(e => e[1]);
  assert.equal(sent.length, 2);
  assert.match(sent[0].route, /attempts\/:id\/feedback-v3$/);
  assert.equal(sent[0].status_class, '2xx');
  assert.equal(sent[0].elapsed_ms, 812);
  assert.match(sent[1].route, /decks\/:id\/slides$/);
  assert.equal(sent[1].status_class, 'network');
});

test('long route words stay readable while long tokens become :id', async () => {
  const f = await setup(() => 0.5);
  await t.setDiagnostics(true);
  t.apiTiming(api + '/presentation-contexts/', 200, 10);
  t.apiTiming(api + '/presentation-contexts/aB3dE5gH7jK9mN1pQ3sT5v/', 200, 10);
  await settle();
  const routes = f.events().map(e => e[1].route);
  assert.match(routes[0], /presentation-contexts$/);
  assert.match(routes[1], /presentation-contexts\/:id$/);
});

test('opting out stops events, forgets unsent reports and resets the Analytics ID', async () => {
  const f = await setup();
  await t.setDiagnostics(true);
  f.calls.length = 0;
  await t.setDiagnostics(false);
  assert.deepEqual(f.calls, [['collection', false], ['forget']]);
  t.featureUsed('qa_open');
  await settle();
  assert.deepEqual(f.events(), []);
});

test('withdrawal returns the Analytics ID once, switches diagnostics off, and sends it with the deletion', async () => {
  const f = await setup();
  await t.setDiagnostics(true);
  const instance = await t.withdrawDiagnostics();
  assert.equal(instance, 'abc123DEF456');
  assert.equal(t.diagnosticsEnabled(), false);
  assert.equal(await t.withdrawDiagnostics(), null);
  assert.ok(f.calls.some(c => c[0] === 'forget'));

  const disk = new Map([]), preference = { choice: 'registered' };
  const secure = { read: async k => disk.get(k) ?? null, write: async (k, v) => { disk.set(k, v); }, remove: async k => { disk.delete(k); } };
  const privacy = { read: () => preference.choice, write: v => { preference.choice = v; }, clear: () => { preference.choice = null; } };
  const access = createStoreAccess(secure, privacy);
  // Enroll once so a credential exists, then withdraw with the instance header.
  const seen = [];
  const transport = async (url, init) => {
    seen.push([url, init]);
    if (url === api + '/installations/') return Response.json({ token: 'A'.repeat(43) }, { status: 201 });
    if (url === api + '/installations/current/') return new Response(null, { status: 204 });
    return Response.json({ ok: true });
  };
  preference.choice = 'enabled';
  await access(api + '/decks/', undefined, transport);
  await access.withdraw(transport, instance);
  const del = seen.find(([url]) => url === api + '/installations/current/');
  assert.equal(new Headers(del[1].headers).get('X-Analytics-Instance'), 'abc123DEF456');
  assert.equal(preference.choice, null);
});
