/** 待機中に新しいリクエストが来て、置き換えられたことを表す */
export class SupersededError extends Error {
  constructor() {
    super('より新しいリクエストに置き換えられました');
  }
}

type Pending = { task: () => Promise<unknown>; resolve: (value: unknown) => void; reject: (error: unknown) => void };

/**
 * 取得元への呼び出し間隔の上限を守るゲート（ADR-0005）。
 * 上限を超えたリクエストはキューに積まず、最新の 1 件だけを待たせる。
 * キューに積むと遅延が累積し、操作後も古い地点の住所が表示され続けるため。
 */
export class LatestOnlyGate {
  private lastStartedAt = Number.NEGATIVE_INFINITY;
  private pending: Pending | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly intervalMs: number) {}

  run<T>(task: () => Promise<T>): Promise<T> {
    const wait = this.lastStartedAt + this.intervalMs - Date.now();
    if (wait <= 0 && !this.pending) return this.start(task);

    this.pending?.reject(new SupersededError());
    return new Promise<T>((resolve, reject) => {
      this.pending = { task, resolve: resolve as (value: unknown) => void, reject };
      this.timer ??= setTimeout(() => this.flush(), Math.max(wait, 0));
    });
  }

  private start<T>(task: () => Promise<T>): Promise<T> {
    this.lastStartedAt = Date.now();
    return task();
  }

  private flush(): void {
    this.timer = undefined;
    const pending = this.pending;
    this.pending = undefined;
    if (!pending) return;
    this.start(pending.task).then(pending.resolve, pending.reject);
  }
}
