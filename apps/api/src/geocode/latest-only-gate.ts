/** 待機中に同じ利用者の新しいリクエストが来て、置き換えられたことを表す */
export class SupersededError extends Error {
  constructor() {
    super('より新しいリクエストに置き換えられました');
  }
}

export class GateDisposedError extends Error {
  constructor() {
    super('アプリの終了により取り消されました');
  }
}

type Pending = { task: () => Promise<unknown>; resolve: (value: unknown) => void; reject: (error: unknown) => void };

/**
 * 取得元への呼び出し間隔の上限を守るゲート（ADR-0005）。
 * - 呼び出し間隔の上限は、全体（すべての利用者）で守る
 * - 待機は利用者ごとに最新の 1 件だけ。同じ利用者の新しいリクエストが来たら、古い方は SupersededError で終える
 *   （キューに積むと遅延が累積し、操作後も古い地点の住所が表示され続けるため）
 * - 別の利用者のリクエストは置き換えず、待ち始めた順に間隔を空けて送る
 */
export class LatestOnlyGate {
  private lastStartedAt = Number.NEGATIVE_INFINITY;
  // Map は挿入順を保つため、待ち始めた順に取り出せる
  private readonly pending = new Map<string, Pending>();
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly intervalMs: number) {}

  run<T>(clientId: string, task: () => Promise<T>): Promise<T> {
    if (this.pending.size === 0 && this.waitMs() <= 0) return this.start(task);

    const previous = this.pending.get(clientId);
    if (previous) {
      this.pending.delete(clientId);
      previous.reject(new SupersededError());
    }
    return new Promise<T>((resolve, reject) => {
      this.pending.set(clientId, { task, resolve: resolve as (value: unknown) => void, reject });
      this.schedule();
    });
  }

  /** 待機中のリクエストを終わらせ、タイマーを止める（アプリの終了時） */
  dispose(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    for (const { reject } of this.pending.values()) reject(new GateDisposedError());
    this.pending.clear();
  }

  private waitMs(): number {
    return this.lastStartedAt + this.intervalMs - Date.now();
  }

  private start<T>(task: () => Promise<T>): Promise<T> {
    this.lastStartedAt = Date.now();
    return task();
  }

  private schedule(): void {
    if (this.timer || this.pending.size === 0) return;
    this.timer = setTimeout(() => this.flush(), Math.max(this.waitMs(), 0));
  }

  private flush(): void {
    this.timer = undefined;
    const next = this.pending.entries().next();
    if (next.done) return;
    const [clientId, pending] = next.value;
    this.pending.delete(clientId);
    this.start(pending.task).then(pending.resolve, pending.reject);
    this.schedule();
  }
}
