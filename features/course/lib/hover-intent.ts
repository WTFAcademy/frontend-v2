// Run an action only when the pointer rests on a target, so sweeping the mouse
// across a chapter list does not download every chapter it crosses.
export const HOVER_INTENT_MS = 150;

type Timers = {
  set: (run: () => void, ms: number) => unknown;
  clear: (id: unknown) => void;
};

const browserTimers: Timers = {
  set: (run, ms) => setTimeout(run, ms),
  clear: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
};

export function createHoverIntent(
  run: (key: string) => void,
  delay = HOVER_INTENT_MS,
  timers: Timers = browserTimers,
) {
  let timer: unknown;
  let pending: string | undefined;
  const cancel = () => {
    if (pending !== undefined) timers.clear(timer);
    pending = undefined;
  };
  return {
    // Pointer arrived: run after the delay unless it leaves first.
    enter(key: string) {
      if (pending === key) return;
      cancel();
      pending = key;
      timer = timers.set(() => {
        pending = undefined;
        run(key);
      }, delay);
    },
    // Pointer left: drop the pending run for this target.
    leave(key: string) {
      if (pending === key) cancel();
    },
    // Deliberate intent (keyboard focus, press): run immediately.
    now(key: string) {
      cancel();
      run(key);
    },
    cancel,
  };
}
