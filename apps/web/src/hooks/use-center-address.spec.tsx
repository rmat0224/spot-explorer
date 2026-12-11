// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import type { LatLng } from "@/lib/geo";
import { type FetchAddress, useCenterAddress } from "./use-center-address";

const TOKYO = { lat: 35.681236, lng: 139.767125 };
const INTERVAL = 1_000;

describe("useCenterAddress（地図の中心の住所）", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const setup = (fetchAddress: FetchAddress) =>
    renderHook((center: LatLng) => useCenterAddress(center, fetchAddress, INTERVAL), { initialProps: TOKYO });

  it("中心の住所を取得して返す", async () => {
    const fetchAddress = vi.fn<FetchAddress>(async () => "東京都千代田区丸の内一丁目");
    const { result } = setup(fetchAddress);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current).toMatchObject({ status: "success", address: "東京都千代田区丸の内一丁目" });
  });

  it("丸めた座標が同じなら、フロントのキャッシュから返し API を呼ばない", async () => {
    const fetchAddress = vi.fn<FetchAddress>(async () => "東京都千代田区丸の内一丁目");
    const { result, rerender } = setup(fetchAddress);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    rerender({ lat: 35.7, lng: 139.8 });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(INTERVAL);
    });
    fetchAddress.mockClear();

    rerender({ lat: 35.68124, lng: 139.76714 });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(INTERVAL);
    });

    expect(fetchAddress).not.toHaveBeenCalled();
    expect(result.current.address).toBe("東京都千代田区丸の内一丁目");
  });

  it("住所がない地点は、成功の状態で住所 null を返す", async () => {
    const { result } = setup(vi.fn<FetchAddress>(async () => null));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current).toMatchObject({ status: "success", address: null });
  });

  it("GEOCODE_SUPERSEDED はエラーとして扱わず、表示を変えない", async () => {
    const fetchAddress = vi
      .fn<FetchAddress>()
      .mockResolvedValueOnce("最初の住所")
      .mockRejectedValueOnce(Object.assign(new Error("superseded"), { code: "GEOCODE_SUPERSEDED" }));
    const { result, rerender } = setup(fetchAddress);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    rerender({ lat: 36, lng: 140 });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(INTERVAL);
    });

    expect(fetchAddress).toHaveBeenCalledTimes(2);
    expect(result.current.status).not.toBe("error");
    expect(result.current.address).toBe("最初の住所");
  });

  it("取得に失敗したら、エラーの状態とエラーコード・参照 ID を返す", async () => {
    const fetchAddress = vi.fn<FetchAddress>(async () => {
      throw Object.assign(new Error("x"), { code: "GEOCODE_UPSTREAM_TIMEOUT", referenceId: "ref-1" });
    });
    const { result } = setup(fetchAddress);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current).toMatchObject({
      status: "error",
      errorCode: "GEOCODE_UPSTREAM_TIMEOUT",
      errorReferenceId: "ref-1",
    });
  });

  it("ドラッグ中は設定した間隔ごとにしか API を呼ばない", async () => {
    const fetchAddress = vi.fn<FetchAddress>(async (center) => `住所${center.lat}`);
    const { rerender } = setup(fetchAddress);

    for (let i = 1; i <= 20; i++) {
      rerender({ lat: 35 + i * 0.01, lng: 139 });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(100);
      });
    }
    await act(async () => {
      await vi.advanceTimersByTimeAsync(INTERVAL);
    });

    // 2 秒間のドラッグ + 末尾で、およそ 1 秒に 1 回（先頭・1 秒後・2 秒後・末尾）
    expect(fetchAddress.mock.calls.length).toBeLessThanOrEqual(4);
    expect(fetchAddress.mock.lastCall![0]).toEqual({ lat: 35.2, lng: 139 });
  });

  it("アンマウントしたら、処理中の住所の取得を中断する", async () => {
    let signal: AbortSignal | undefined;
    const fetchAddress = vi.fn<FetchAddress>((_center, received) => {
      signal = received;
      return new Promise(() => undefined);
    });
    const { unmount } = setup(fetchAddress);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    unmount();

    expect(signal?.aborted).toBe(true);
  });
});
