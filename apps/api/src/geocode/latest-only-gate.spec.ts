import { LatestOnlyGate, SupersededError } from './latest-only-gate.ts';

describe('LatestOnlyGate（呼び出し間隔の制御。待機は最新の 1 件だけ）', () => {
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

    await expect(gate.run(first)).resolves.toBe('1');
    expect(first).toHaveBeenCalledTimes(1);
  });

  it('1 秒以内の 2 件目は待機し、前回の送信から 1 秒後に送られる', async () => {
    const gate = new LatestOnlyGate(1_000);
    await gate.run(task('1'));
    vi.advanceTimersByTime(300);

    const second = task('2');
    const pending = gate.run(second);
    expect(second).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(699);
    expect(second).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toBe('2');
  });

  it('待機中に 3 件目が来ると、2 件目は SupersededError で終わり、3 件目が待機枠に入る', async () => {
    const gate = new LatestOnlyGate(1_000);
    await gate.run(task('1'));

    const second = task('2');
    const third = task('3');
    const pendingSecond = gate.run(second);
    const pendingThird = gate.run(third);

    await expect(pendingSecond).rejects.toBeInstanceOf(SupersededError);
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(pendingThird).resolves.toBe('3');
    expect(second).not.toHaveBeenCalled();
  });

  it('間隔は設定値に従う', async () => {
    const gate = new LatestOnlyGate(250);
    await gate.run(task('1'));

    const second = task('2');
    const pending = gate.run(second);
    await vi.advanceTimersByTimeAsync(250);

    await expect(pending).resolves.toBe('2');
  });

  it('間隔が空いていれば、待たずに送られる', async () => {
    const gate = new LatestOnlyGate(1_000);
    await gate.run(task('1'));
    vi.advanceTimersByTime(1_500);

    const second = task('2');
    await expect(gate.run(second)).resolves.toBe('2');
  });
});
