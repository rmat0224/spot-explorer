"use client";

import type { SearchStatus } from "@/hooks/use-spot-search";
import { formatKilometers } from "@/lib/format";
import { errorMessage, messages } from "@/lib/messages";
import { RADIUS_PRESETS_KM } from "./radius-control";

type Props = {
  status: SearchStatus;
  count: number;
  truncated: boolean;
  maxResults: number;
  radiusKm: number;
  errorCode?: string;
  onWiden: (radiusKm: number) => void;
};

/** 検索の状態（件数・0 件・上限到達・エラー）。0 件のときは半径を広げる操作を促す（ADR-0004） */
export function SearchStatusMessage({ status, count, truncated, maxResults, radiusKm, errorCode, onWiden }: Props) {
  if (status === "error") {
    return (
      <p role="alert" className="text-sm text-red-700">
        {messages.ui.searchFailed}: {errorMessage(errorCode ?? "fallback")}
      </p>
    );
  }
  if (status === "idle") return null;

  const nextRadius = RADIUS_PRESETS_KM.find((preset) => preset > radiusKm);
  return (
    <div className="space-y-1 text-sm" aria-live="polite">
      <p className="font-medium" data-testid="result-count">
        {messages.ui.resultCount(count)}
      </p>
      {status === "success" && count === 0 && (
        <div className="rounded-md bg-gray-50 p-3 text-gray-700">
          <p>{messages.ui.noResults}</p>
          {nextRadius && (
            <button
              type="button"
              onClick={() => onWiden(nextRadius)}
              className="mt-2 rounded-md bg-blue-600 px-3 py-1 text-white hover:bg-blue-700"
            >
              {messages.ui.widenRadius(formatKilometers(nextRadius))}
            </button>
          )}
        </div>
      )}
      {truncated && <p className="text-amber-700">{messages.ui.truncated(maxResults)}</p>}
    </div>
  );
}
