export type Throttled<A> = { call: (arg: A) => void; cancel: () => void };

/**
 * 間引き（先頭 + 末尾）。最初の呼び出しはすぐに実行し、間隔内の呼び出しは間隔の終わりに最新の引数で 1 回だけ実行する。
 * 末尾の実行があるため、ドラッグを終えた位置も必ず実行される（ADR-0005）。
 */
export const createThrottle = <A>(fn: (arg: A) => void, intervalMs: number): Throttled<A> => {
  let lastRunAt = Number.NEGATIVE_INFINITY;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: { arg: A } | undefined;

  const run = (arg: A) => {
    lastRunAt = Date.now();
    fn(arg);
  };

  return {
    call(arg) {
      const wait = lastRunAt + intervalMs - Date.now();
      if (wait <= 0 && !timer) {
        run(arg);
        return;
      }
      pending = { arg };
      timer ??= setTimeout(() => {
        timer = undefined;
        const next = pending;
        pending = undefined;
        if (next) run(next.arg);
      }, Math.max(wait, 0));
    },
    cancel() {
      clearTimeout(timer);
      timer = undefined;
      pending = undefined;
    },
  };
};
