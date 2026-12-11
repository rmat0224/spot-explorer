import { LatestOnlyGate, SupersededError } from './latest-only-gate.ts';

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
});
