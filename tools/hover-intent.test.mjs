import assert from "node:assert/strict";
import test from "node:test";
import {
  createHoverIntent,
  HOVER_INTENT_MS,
} from "../features/course/lib/hover-intent.ts";

function fakeTimers() {
  let now = 0;
  let next = 0;
  const queue = new Map();
  return {
    set(run, ms) {
      queue.set(++next, { at: now + ms, run });
      return next;
    },
    clear(id) {
      queue.delete(id);
    },
    advance(ms) {
      now += ms;
      for (const [id, t] of [...queue].sort((a, b) => a[1].at - b[1].at))
        if (t.at <= now) {
          queue.delete(id);
          t.run();
        }
    },
    get pending() {
      return queue.size;
    },
  };
}

test("hover runs only after the pointer rests for the delay", () => {
  const timers = fakeTimers();
  const runs = [];
  const intent = createHoverIntent((k) => runs.push(k), HOVER_INTENT_MS, timers);
  intent.enter("a");
  timers.advance(HOVER_INTENT_MS - 1);
  assert.deepEqual(runs, []);
  timers.advance(1);
  assert.deepEqual(runs, ["a"]);
  assert.equal(timers.pending, 0);
});

test("leaving before the delay cancels; sweeping runs only the resting target", () => {
  const timers = fakeTimers();
  const runs = [];
  const intent = createHoverIntent((k) => runs.push(k), 150, timers);
  intent.enter("a");
  timers.advance(100);
  intent.leave("a");
  intent.enter("b");
  timers.advance(50);
  intent.enter("c"); // moving on cancels b even without a leave event
  timers.advance(149);
  assert.deepEqual(runs, []);
  timers.advance(1);
  assert.deepEqual(runs, ["c"]);
});

test("re-entering the pending target does not restart the delay", () => {
  const timers = fakeTimers();
  const runs = [];
  const intent = createHoverIntent((k) => runs.push(k), 150, timers);
  intent.enter("a");
  timers.advance(100);
  intent.enter("a");
  timers.advance(50);
  assert.deepEqual(runs, ["a"]);
});

test("leave for another target keeps the pending run", () => {
  const timers = fakeTimers();
  const runs = [];
  const intent = createHoverIntent((k) => runs.push(k), 150, timers);
  intent.enter("b");
  intent.leave("a");
  timers.advance(150);
  assert.deepEqual(runs, ["b"]);
});

test("focus or press runs immediately and drops a pending hover", () => {
  const timers = fakeTimers();
  const runs = [];
  const intent = createHoverIntent((k) => runs.push(k), 150, timers);
  intent.enter("a");
  intent.now("b");
  assert.deepEqual(runs, ["b"]);
  timers.advance(500);
  assert.deepEqual(runs, ["b"]);
});

test("cancel clears a pending run (unmount)", () => {
  const timers = fakeTimers();
  const runs = [];
  const intent = createHoverIntent((k) => runs.push(k), 150, timers);
  intent.enter("a");
  intent.cancel();
  timers.advance(500);
  assert.deepEqual(runs, []);
  assert.equal(timers.pending, 0);
});
