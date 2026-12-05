// Claude (Anthropic), 2026-12-05: every upward pull of Audience Q&A ends fully open or back in its hint. JJ saw Q&A stop
// half-way over the review page, mostly after a pause mid-swipe. A finger update that reached the UI thread after the
// release had started the spring held the page where it was; a lost release left the pull pending.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { resolve, load } from './helpers/library-screen-loader.mjs';

registerHooks({ resolve, load });
const { createQaPull, lazyQaPull, PULL_RELEASE_GRACE_MS } = await import('../src/screens/qaPullControl.ts');
const { pullHolds, pullOpens, pullProgress } = await import('../src/design/waterDrop.ts');

const H = 844;
/** Travel (points, negative is up) that raises Q&A to progress p. */
const dyAt = p => -p * 0.8 * H;

/** The shell around one pull: a record of what it was told, a page that registered (or not), and timers run by hand. */
function shell({ registered = true } = {}) {
  const log = [], timers = [];
  const top = { screen: 'full', nav: 'fade', deckId: 'deck', slide: 0, sel: 2, from: 'rehearse', visit: 7 };
  let visit = 7, stack = [top], shown = null;
  const control = {
    animate: (to, v0, options = {}) => { log.push(['animate', to, v0]); control.done = options.onDone ?? null; },
    finish() { const done = control.done; control.done = null; done?.(); },
  };
  const pull = createQaPull({
    top: () => stack.at(-1),
    nextVisit: () => ++visit,
    height: () => H,
    control: v => registered && shown?.visit === v ? control : undefined,
    setDy: dy => log.push(['dy', dy]),
    show: layer => { shown = layer; log.push(['show', layer.visit]); },
    commit: layer => { stack = [...stack, layer]; shown = null; log.push(['commit', layer.visit]); },
    drop: v => { if (shown?.visit === v) shown = null; log.push(['drop', v]); },
    defer: (run, ms) => { timers.push({ run, ms }); },
  });
  return { pull, log, control, timers, stack: () => stack, shown: () => shown, runTimers: () => timers.splice(0).forEach(t => t.run()) };
}
const at = { x: 260, y: 796, radius: 22 };

test('a release after a pause at any height opens Q&A fully or puts it back, and clears the pull first', () => {
  for (const p of [0.2, 0.3, 0.5]) {
    const s = shell();
    assert.equal(s.pull.start({ deckId: 'deck', sel: 2, from: 'full' }, at), true);
    s.pull.move(dyAt(p / 2));
    s.pull.move(dyAt(p));
    // The finger rests, then lifts without moving: the page reports no speed.
    const opened = s.pull.release(dyAt(p), 0);
    assert.equal(opened, pullOpens(pullProgress(dyAt(p), H), 0));
    assert.equal(opened, p > 0.28, `p ${p}`);
    const clear = s.log.findIndex(e => e[0] === 'dy' && Number.isNaN(e[1]));
    const spring = s.log.findIndex(e => e[0] === 'animate');
    assert.ok(clear >= 0 && clear < spring, 'the pull is cleared before the spring starts');
    assert.deepEqual(s.log[spring], ['animate', opened ? 1 : 0, -0 / (0.8 * H)]);
    if (opened) {
      assert.equal(s.stack().at(-1).screen, 'qa');
      assert.equal(s.stack().at(-1).origin.pull, false);
      assert.equal(s.pull.busy(), false);
    } else {
      assert.equal(s.pull.busy(), true, 'Q&A stays mounted while it shrinks back');
      s.control.finish();
      assert.deepEqual(s.log.at(-1), ['drop', 8]);
      assert.equal(s.pull.busy(), false);
      assert.equal(s.stack().length, 1, 'the review page stays');
    }
    assert.equal(s.pull.active(), false);
  }
});

test('a finger update that arrives after the release cannot hold the page half-way', () => {
  // While the finger is down, each update holds the page.
  assert.equal(pullHolds(dyAt(0.4), 0, 0), true);
  // Once released, the pull is NaN and the page's spring runs (or it closes): late updates are ignored.
  assert.equal(pullHolds(Number.NaN, 0, 0), false);
  assert.equal(pullHolds(dyAt(0.4), 1, 0), false, 'the opening spring is running');
  assert.equal(pullHolds(dyAt(0.2), 1, 1), false, 'the page is closing');
  // The shell clears the pull as the very last update of the gesture, so the UI thread ends on NaN.
  const s = shell();
  s.pull.start({}, at);
  s.pull.move(dyAt(0.45));
  s.pull.release(dyAt(0.45), 0);
  s.pull.move(dyAt(0.46));
  const updates = s.log.filter(e => e[0] === 'dy').map(e => e[1]);
  assert.ok(Number.isNaN(updates.at(-1)), 'nothing reaches the page after the release');
});

test('when the finger lifts and no release arrives, the shell decides from where the finger was', () => {
  const open = shell();
  open.pull.start({}, at);
  open.pull.move(dyAt(0.5));
  open.pull.fingerUp();
  assert.equal(open.timers[0].ms, PULL_RELEASE_GRACE_MS);
  open.runTimers();
  assert.equal(open.stack().at(-1).screen, 'qa');
  assert.deepEqual(open.log.filter(e => e[0] === 'animate'), [['animate', 1, -0 / (0.8 * H)]]);

  const back = shell();
  back.pull.start({}, at);
  back.pull.move(dyAt(0.15));
  back.pull.fingerUp();
  back.runTimers();
  assert.deepEqual(back.log.filter(e => e[0] === 'animate').map(e => e[1]), [0]);
  back.control.finish();
  assert.equal(back.pull.busy(), false);

  // A release that arrives first wins; the shell's own check then does nothing.
  const normal = shell();
  normal.pull.start({}, at);
  normal.pull.move(dyAt(0.4));
  normal.pull.fingerUp();
  assert.equal(normal.pull.release(dyAt(0.4), 0), true);
  normal.runTimers();
  assert.equal(normal.log.filter(e => e[0] === 'commit').length, 1);
  // Lifting a finger with no pull does nothing.
  const idle = shell();
  idle.pull.fingerUp();
  assert.equal(idle.timers.length, 0);
});

test('Q&A that opens before it was drawn starts where the finger left it; one that closes is dropped at once', () => {
  const s = shell({ registered: false });
  s.pull.start({}, at);
  s.pull.move(dyAt(0.6));
  assert.equal(s.pull.release(dyAt(0.6), -500), true);
  const layer = s.stack().at(-1);
  assert.equal(layer.origin.initialProgress, pullProgress(dyAt(0.6), H));
  assert.equal(layer.origin.v, 500 / (0.8 * H));
  assert.equal(s.log.some(e => e[0] === 'animate'), false, 'the page opens itself when it mounts');

  const closed = shell({ registered: false });
  closed.pull.start({}, at);
  closed.pull.move(dyAt(0.1));
  assert.equal(closed.pull.release(dyAt(0.1), 0), false);
  assert.deepEqual(closed.log.at(-1), ['drop', 8]);
  assert.equal(closed.pull.busy(), false);

  // A registered page keeps its own progress: no starting point is handed over.
  const drawn = shell();
  drawn.pull.start({}, at);
  drawn.pull.release(dyAt(0.6), 0);
  assert.equal(drawn.stack().at(-1).origin.initialProgress, undefined);
});

test('one pull at a time, and only while the finger is down', () => {
  const s = shell();
  assert.equal(s.pull.start({ sel: 1, from: 'full' }, at), true);
  assert.equal(s.pull.active(), true);
  assert.equal(s.pull.start({ sel: 1 }, at), false, 'a second pull waits');
  assert.deepEqual(s.stack().length, 1);
  const layer = s.shown();
  assert.equal(layer.screen, 'qa');
  assert.equal(layer.from, 'full');
  assert.equal(layer.sel, 1);
  assert.equal(layer.deckId, 'deck', 'it keeps the page it rose from');
  assert.deepEqual(layer.origin, { x: 260, y: 796, radius: 22, dir: 'center', v: 0, water: true, pull: true });
  s.pull.move(Number.NaN);
  assert.deepEqual(s.log.filter(e => e[0] === 'dy').map(e => e[1]), [0], 'a broken update is ignored');
  assert.equal(s.pull.release(dyAt(0.1), 0), false);
  assert.equal(s.pull.active(), false);
  assert.equal(s.pull.start({}, at), false, 'still shrinking back');
  assert.equal(s.pull.release(dyAt(0.9), 0), false, 'a second release changes nothing');
  s.pull.move(dyAt(0.9));
  assert.equal(s.log.filter(e => e[0] === 'animate').length, 1);
  s.control.finish();
  assert.equal(s.pull.start({}, at), true, 'the next pull starts once it has');
  // A fast flick opens from a short pull; a speed the gesture could not measure counts as none.
  assert.equal(s.pull.release(dyAt(0.1), -1000), true);
  const t = shell();
  t.pull.start({}, at);
  assert.equal(t.pull.release(dyAt(0.1), Number.NaN), false);
  const u = shell();
  u.pull.start({}, at);
  assert.equal(u.pull.release(Number.NaN, 0), false);
});

test('the shell builds its pull on first use, once', () => {
  let builds = 0;
  const s = shell();
  const lazy = lazyQaPull(() => { builds++; return { top: () => ({ screen: 'review', nav: 'fade', deckId: 'd', slide: 0, sel: 0, from: 'full', visit: 1 }),
    nextVisit: () => 2, height: () => H, control: () => undefined, setDy: () => undefined, show: () => undefined,
    commit: layer => s.log.push(['commit', layer.visit]), drop: () => undefined, defer: run => run() }; });
  assert.equal(builds, 0);
  assert.equal(lazy.busy(), false);
  assert.equal(lazy.start({ from: 'review' }, at), true);
  lazy.move(dyAt(0.5));
  assert.equal(lazy.active(), true);
  lazy.fingerUp();
  assert.equal(lazy.active(), false);
  assert.deepEqual(s.log.at(-1), ['commit', 2]);
  assert.equal(lazy.release(dyAt(0.5), 0), false);
  assert.equal(builds, 1);
});
