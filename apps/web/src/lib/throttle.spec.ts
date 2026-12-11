import { createThrottle } from "./throttle";

describe("createThrottle（先頭 + 末尾。間隔内の呼び出しは最新の引数で 1 回にまとめる）", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("最初の呼び出しはすぐに実行する", () => {
    const fn = vi.fn();
    const throttled = createThrottle(fn, 1_000);

    throttled.call("a");

    expect(fn).toHaveBeenCalledWith("a");
  });

  it("間隔内の呼び出しは、間隔の終わりに最新の引数で 1 回だけ実行する（ドラッグ終了時の位置も必ず取得する）", () => {
    const fn = vi.fn();
    const throttled = createThrottle(fn, 1_000);

    throttled.call("a");
    vi.advanceTimersByTime(200);
    throttled.call("b");
    throttled.call("c");
    expect(fn).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(800);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenLastCalledWith("c");
  });

  it("ドラッグ中は、間隔ごとに最新の位置で実行する", () => {
    const fn = vi.fn();
    const throttled = createThrottle(fn, 1_000);

    for (let ms = 0; ms <= 2_500; ms += 100) {
      throttled.call(ms);
      vi.advanceTimersByTime(100);
    }
    vi.advanceTimersByTime(1_000);

    expect(fn.mock.calls.map(([value]) => value)).toEqual([0, 900, 1900, 2500]);
  });

  it("間隔が空いていれば、待たずに実行する", () => {
    const fn = vi.fn();
    const throttled = createThrottle(fn, 1_000);

    throttled.call("a");
    vi.advanceTimersByTime(1_500);
    throttled.call("b");

    expect(fn).toHaveBeenLastCalledWith("b");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("前回の実行からちょうど間隔が経っていれば、待たずに実行する（境界）", () => {
    const fn = vi.fn();
    const throttled = createThrottle(fn, 1_000);
    throttled.call("a");
    vi.advanceTimersByTime(1_000);

    throttled.call("b");

    expect(fn).toHaveBeenLastCalledWith("b");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cancel で、待機中の実行を取り消す", () => {
    const fn = vi.fn();
    const throttled = createThrottle(fn, 1_000);

    throttled.call("a");
    throttled.call("b");
    throttled.cancel();
    vi.advanceTimersByTime(1_000);

    expect(fn).toHaveBeenCalledTimes(1);
  });
});
