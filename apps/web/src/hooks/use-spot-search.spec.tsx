// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import type { SearchSpotsResponse } from "@/lib/api/types";
import type { Circle } from "@/lib/search-reuse";
import { SEARCH_DEBOUNCE_MS, type SearchSpots, useSpotSearch } from "./use-spot-search";

const TOKYO = { lat: 35.681236, lng: 139.767125 };
const response = (names: string[], truncated = false): SearchSpotsResponse => ({
  items: names.map((name, i) => ({
    id: name,
    name,
    category: "c",
    address: null,
    lat: TOKYO.lat + i * 0.001,
    lng: TOKYO.lng,
    distanceMeters: i * 111,
  })),
  truncated,
});

describe("useSpotSearch（検索の制御）", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const setup = (search: (circle: Circle, signal: AbortSignal) => Promise<SearchSpotsResponse>) =>
    renderHook((circle: Circle) => useSpotSearch(circle, search), {
      initialProps: { center: TOKYO, radiusKm: 10 },
    });

  it("地図の移動が止まってから debounce 後に検索する", async () => {
    const search = vi.fn<SearchSpots>(async () => response(["A"]));
    const { result } = setup(search);

    expect(search).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
    });

    expect(search).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("success");
    expect(result.current.items.map((s) => s.name)).toEqual(["A"]);
  });

  it("debounce の間に続けて動かしても、最後の位置で 1 回だけ検索する", async () => {
    const search = vi.fn<SearchSpots>(async () => response(["A"]));
    const { rerender } = setup(search);

    rerender({ center: { lat: 35.7, lng: 139.8 }, radiusKm: 10 });
    rerender({ center: { lat: 36, lng: 140 }, radiusKm: 10 });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
    });

    expect(search).toHaveBeenCalledTimes(1);
    expect(search.mock.calls[0]![0]).toEqual({ center: { lat: 36, lng: 140 }, radiusKm: 10 });
  });

  it("新しい検索が始まると前の検索は中断され、古い結果で上書きされない", async () => {
    const signals: AbortSignal[] = [];
    let resolveFirst: (value: SearchSpotsResponse) => void = () => undefined;
    const search = vi
      .fn<(circle: Circle, signal: AbortSignal) => Promise<SearchSpotsResponse>>()
      .mockImplementationOnce((_c, signal) => {
        signals.push(signal);
        return new Promise((resolve) => {
          resolveFirst = resolve;
        });
      })
      .mockImplementationOnce(async (_c, signal) => {
        signals.push(signal);
        return response(["新しい結果"]);
      });
    const { result, rerender } = setup(search);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
    });

    rerender({ center: { lat: 43, lng: 141 }, radiusKm: 10 });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
    });
    await act(async () => {
      resolveFirst(response(["古い結果"]));
    });

    expect(signals[0]!.aborted).toBe(true);
    expect(result.current.items.map((s) => s.name)).toEqual(["新しい結果"]);
  });

  it("検索中も前回の結果を表示したまま、ローディング状態になる", async () => {
    let resolveSecond: (value: SearchSpotsResponse) => void = () => undefined;
    const search = vi
      .fn<(circle: Circle, signal: AbortSignal) => Promise<SearchSpotsResponse>>()
      .mockResolvedValueOnce(response(["前回"]))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecond = resolve;
          }),
      );
    const { result, rerender } = setup(search);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
    });

    rerender({ center: { lat: 43, lng: 141 }, radiusKm: 10 });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
    });

    expect(result.current.status).toBe("loading");
    expect(result.current.items.map((s) => s.name)).toEqual(["前回"]);
    await act(async () => {
      resolveSecond(response(["今回"]));
    });
    expect(result.current.status).toBe("success");
  });

  it("半径の変更でも検索する", async () => {
    const search = vi.fn<SearchSpots>(async () => response(["A"]));
    const { rerender } = setup(search);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
    });

    rerender({ center: TOKYO, radiusKm: 50 });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
    });

    expect(search).toHaveBeenCalledTimes(2);
    expect(search.mock.calls[1]![0]).toEqual({ center: TOKYO, radiusKm: 50 });
  });

  it("新しい円が前回の円の内側なら API を呼ばずに、前回の結果から絞り込む", async () => {
    // A・B は東京駅から 0 m・約 111 m、「遠い」は約 2.2 km（半径 1 km の円の外）
    const far = { ...response(["遠い"]).items[0]!, lat: TOKYO.lat + 0.02, distanceMeters: 2_224 };
    const search = vi.fn<SearchSpots>(async () => {
      const { items } = response(["A", "B"]);
      return { items: [...items, far], truncated: false };
    });
    const { result, rerender } = setup(search);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
    });

    rerender({ center: TOKYO, radiusKm: 1 });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
    });

    expect(search).toHaveBeenCalledTimes(1);
    expect(result.current.items.map((s) => s.name)).toEqual(["A", "B"]);
    expect(result.current.circle).toEqual({ center: TOKYO, radiusKm: 1 });
  });

  it("中断した検索が後から失敗しても、エラーの状態にしない（次の検索の結果を待つ）", async () => {
    let rejectFirst: (error: unknown) => void = () => undefined;
    const search = vi
      .fn<(circle: Circle, signal: AbortSignal) => Promise<SearchSpotsResponse>>()
      .mockImplementationOnce(() => new Promise((_resolve, reject) => (rejectFirst = reject)))
      .mockImplementationOnce(() => new Promise(() => undefined));
    const { result, rerender } = setup(search);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
    });

    rerender({ center: { lat: 43, lng: 141 }, radiusKm: 10 });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
    });
    await act(async () => {
      rejectFirst(Object.assign(new Error("x"), { code: "INTERNAL_ERROR" }));
    });

    expect(result.current.status).toBe("loading");
    expect(result.current.errorCode).toBeUndefined();
  });

  it("検索に失敗したら、エラーの状態とエラーコードを返す", async () => {
    const search = vi.fn<SearchSpots>(async () => {
      throw Object.assign(new Error("x"), { code: "INTERNAL_ERROR", referenceId: "ref-9" });
    });
    const { result } = setup(search);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
    });

    expect(result.current.status).toBe("error");
    expect(result.current.errorCode).toBe("INTERNAL_ERROR");
    expect(result.current.errorReferenceId).toBe("ref-9");
  });
});
