"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { coordinateKey } from "@/lib/coordinate";
import type { LatLng } from "@/lib/geo";
import { createThrottle, type Throttled } from "@/lib/throttle";

/** 住所を取得する。住所がない地点は null。エラーは { code } を持つ例外 */
export type FetchAddress = (center: LatLng, signal: AbortSignal) => Promise<string | null>;

type State = {
  status: "idle" | "loading" | "success" | "error";
  address?: string | null;
  errorCode?: string;
  /** API が返した参照 ID（通信自体の失敗のときはない） */
  errorReferenceId?: string;
};

// Nominatim の利用方針（1 秒 1 回）に合わせる。バックでも同じ上限を守っている（ADR-0005）
export const ADDRESS_INTERVAL_MS = 1_000;

/**
 * 地図の中心の住所（ADR-0005）。
 * - ドラッグ中も間引いて取得する（先頭 + 末尾。最新の位置を使う）
 * - 丸めた座標が同じなら、フロントのキャッシュから返して API を呼ばない
 * - GEOCODE_SUPERSEDED（より新しいリクエストに置き換えられた）はエラーとして扱わない
 * - 古い地点の結果で、新しい地点の表示を上書きしない
 */
export function useCenterAddress(center: LatLng, fetchAddress: FetchAddress, intervalMs = ADDRESS_INTERVAL_MS) {
  const [state, setState] = useState<State>({ status: "idle" });
  const cache = useRef(new Map<string, string | null>());
  const latestKey = useRef<string>("");
  const controller = useRef<AbortController | undefined>(undefined);
  const fetchRef = useRef(fetchAddress);
  useLayoutEffect(() => {
    fetchRef.current = fetchAddress;
  });

  const throttle = useRef<Throttled<LatLng> | null>(null);

  useEffect(() => {
    const load = (target: LatLng) => {
      const key = coordinateKey(target);
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;
      setState((previous) => ({ ...previous, status: "loading" }));

      fetchRef.current(target, current.signal).then(
        (address) => {
          cache.current.set(key, address);
          if (key === latestKey.current) setState({ status: "success", address });
        },
        (error: unknown) => {
          if (current.signal.aborted || key !== latestKey.current) return;
          const { code, referenceId } = error as { code?: unknown; referenceId?: unknown };
          if (code === "GEOCODE_SUPERSEDED") {
            setState((previous) => ({ ...previous, status: previous.address === undefined ? "idle" : "success" }));
            return;
          }
          setState((previous) => ({
            ...previous,
            status: "error",
            errorCode: typeof code === "string" ? code : "fallback",
            errorReferenceId: typeof referenceId === "string" ? referenceId : undefined,
          }));
        },
      );
    };
    const created = createThrottle(load, intervalMs);
    throttle.current = created;
    return () => {
      created.cancel();
      // 処理中の取得も中断する（ADR-0005。検索と同じ）
      controller.current?.abort();
      throttle.current = null;
    };
  }, [intervalMs]);

  const { lat, lng } = center;
  useEffect(() => {
    const key = coordinateKey({ lat, lng });
    latestKey.current = key;
    if (cache.current.has(key)) {
      // 待機中の古い地点の取得は取り消す
      throttle.current?.cancel();
      setState({ status: "success", address: cache.current.get(key) });
      return;
    }
    throttle.current?.call({ lat, lng });
  }, [lat, lng]);

  return state;
}
