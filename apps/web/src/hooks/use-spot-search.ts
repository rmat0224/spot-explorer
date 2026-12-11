"use client";

import { useEffect, useRef, useState } from "react";
import type { SearchSpotsResponse, SpotResult } from "@/lib/api/types";
import { type Circle, canReuse, reuseResult, type SearchResult } from "@/lib/search-reuse";

export const SEARCH_DEBOUNCE_MS = 300;

export type SearchSpots = (circle: Circle, signal: AbortSignal) => Promise<SearchSpotsResponse>;
export type SearchStatus = "idle" | "loading" | "success" | "error";

type State = { status: SearchStatus; result?: SearchResult; errorCode?: string; errorReferenceId?: string };

/**
 * 地図の中心と半径からスポットを検索する（ADR-0004）。
 * - 変化が止まってから debounce 後に検索する
 * - 新しい円が前回取得した円の内側なら、API を呼ばずに前回の結果から絞り込む
 * - 新しい検索が始まったら前の検索は中断し、古い結果で上書きしない
 * - 検索中も前回の結果を表示したままにする（ちらつき防止）
 */
export function useSpotSearch(circle: Circle, search: SearchSpots) {
  const [state, setState] = useState<State>({ status: "idle" });
  // 再利用の元にするのは、API から取得した結果だけ（絞り込んだ結果は円が小さいため）
  const lastFetched = useRef<SearchResult | undefined>(undefined);
  const { lat, lng } = circle.center;
  const { radiusKm } = circle;

  useEffect(() => {
    const controller = new AbortController();
    const target: Circle = { center: { lat, lng }, radiusKm };

    const timer = setTimeout(async () => {
      if (canReuse(lastFetched.current, target)) {
        setState({ status: "success", result: reuseResult(lastFetched.current, target) });
        return;
      }

      setState((current) => ({ ...current, status: "loading" }));
      try {
        const response = await search(target, controller.signal);
        if (controller.signal.aborted) return;
        const result: SearchResult = { circle: target, items: response.items, truncated: response.truncated };
        lastFetched.current = result;
        setState({ status: "success", result });
      } catch (error) {
        if (controller.signal.aborted) return;
        const { code, referenceId } = error as { code?: unknown; referenceId?: unknown };
        setState((current) => ({
          ...current,
          status: "error",
          errorCode: typeof code === "string" ? code : "fallback",
          errorReferenceId: typeof referenceId === "string" ? referenceId : undefined,
        }));
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [lat, lng, radiusKm, search]);

  return {
    status: state.status,
    items: state.result?.items ?? ([] as SpotResult[]),
    truncated: state.result?.truncated ?? false,
    circle: state.result?.circle,
    errorCode: state.errorCode,
    errorReferenceId: state.errorReferenceId,
  };
}
