import { LatestOnlyGate, RequestAbortedError, SupersededError } from './latest-only-gate.ts';

describe('LatestOnlyGate（取得元への呼び出し間隔は全体で守り、置き換えは利用者ごと）', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const task = (value: string) => vi.fn(async () => value);

  it('最初のリクエストはすぐに送られる', async () => {
    const gate = new LatestOnlyGate(1_000);
    const first = task('1');

    await expect(gate.run('A', first)).resolves.toBe('1');
    expect(first).toHaveBeenCalledTimes(1);
  });

  it('1 秒以内の 2 件目は待機し、前回の送信から 1 秒後に送られる', async () => {
    const gate = new LatestOnlyGate(1_000);
    await gate.run('A', task('1'));
    vi.advanceTimersByTime(300);

    const second = task('2');
    const pending = gate.run('A', second);
    expect(second).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(699);
    expect(second).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toBe('2');
  });

  it('同じ利用者の待機中に新しいリクエストが来ると、古い方は SupersededError で終わる', async () => {
    const gate = new LatestOnlyGate(1_000);
    await gate.run('A', task('1'));

    const second = task('2');
    const pendingSecond = gate.run('A', second);
    const pendingThird = gate.run('A', task('3'));

    await expect(pendingSecond).rejects.toBeInstanceOf(SupersededError);
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(pendingThird).resolves.toBe('3');
    expect(second).not.toHaveBeenCalled();
  });

  it('別の利用者のリクエストは置き換えず、待った順に間隔を空けて送る', async () => {
    const gate = new LatestOnlyGate(1_000);
    await gate.run('A', task('A1'));

    const forA = gate.run('A', task('A2'));
    const b = task('B1');
    const forB = gate.run('B', b);

    await vi.advanceTimersByTimeAsync(1_000);
    await expect(forA).resolves.toBe('A2');
    expect(b).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(forB).resolves.toBe('B1');
  });

  it('間隔が空いていれば、待たずに送られる', async () => {
    const gate = new LatestOnlyGate(1_000);
    await gate.run('A', task('1'));
    vi.advanceTimersByTime(1_500);

    await expect(gate.run('B', task('2'))).resolves.toBe('2');
  });

  it('前回の送信からちょうど間隔が経っていれば、待たずに送る（境界）', async () => {
    const gate = new LatestOnlyGate(1_000);
    await gate.run('A', task('1'));
    vi.advanceTimersByTime(1_000);
    const second = task('2');

    const pending = gate.run('B', second);

    expect(second).toHaveBeenCalledTimes(1);
    await expect(pending).resolves.toBe('2');
  });

  it('dispose で、待機中のリクエストを終わらせ、タイマーを残さない', async () => {
    const gate = new LatestOnlyGate(1_000);
    await gate.run('A', task('1'));
    const waiting = task('2');
    const pending = gate.run('A', waiting);

    gate.dispose();

    await expect(pending).rejects.toThrow();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(waiting).not.toHaveBeenCalled();
  });

  it('待機中に利用者が離れたら（中断）、取得元に送らずに終え、後ろの利用者を待たせない', async () => {
    const gate = new LatestOnlyGate(1_000);
    await gate.run('A', task('A1'));

    const controller = new AbortController();
    const abandoned = task('B1');
    const forB = gate.run('B', abandoned, controller.signal);
    const c = task('C1');
    const forC = gate.run('C', c);

    controller.abort();
    await expect(forB).rejects.toBeInstanceOf(RequestAbortedError);

    // B が抜けたため、C は前回の送信から 1 秒後（B の順番）に送られる
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(forC).resolves.toBe('C1');
    expect(abandoned).not.toHaveBeenCalled();
  });

  it('すでに中断されたリクエストは、取得元に送らない', async () => {
    const gate = new LatestOnlyGate(1_000);
    const controller = new AbortController();
    controller.abort();
    const abandoned = task('1');

    await expect(gate.run('A', abandoned, controller.signal)).rejects.toBeInstanceOf(RequestAbortedError);
    expect(abandoned).not.toHaveBeenCalled();
    // 送っていないため、次のリクエストは待たずに送られる
    await expect(gate.run('B', task('2'))).resolves.toBe('2');
  });

  it('取得元に送った後の中断は、結果に影響しない（送った呼び出しは取り消せない）', async () => {
    const gate = new LatestOnlyGate(1_000);
    const controller = new AbortController();
    const pending = gate.run('A', task('1'), controller.signal);
    controller.abort();

    await expect(pending).resolves.toBe('1');
  });

  it('置き換えられたリクエストを後から中断しても、置き換えた側のリクエストは残る', async () => {
    const gate = new LatestOnlyGate(1_000);
    await gate.run('A', task('1'));
    const controller = new AbortController();
    const second = gate.run('A', task('2'), controller.signal);
    const third = gate.run('A', task('3'));
    await expect(second).rejects.toBeInstanceOf(SupersededError);

    controller.abort();
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(third).resolves.toBe('3');
  });
});
