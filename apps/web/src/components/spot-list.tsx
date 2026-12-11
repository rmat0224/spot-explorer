"use client";

import { useEffect, useRef } from "react";
import type { SpotResult } from "@/lib/api/types";
import { formatDistance } from "@/lib/format";

type Props = { spots: SpotResult[]; selectedId?: string; onSelect: (spot: SpotResult) => void };

/** 検索結果のリスト（距離の近い順）。選択中の行は強調し、見える位置までスクロールする */
export function SpotList({ spots, selectedId, onSelect }: Props) {
  const selectedRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  return (
    <ul className="divide-y divide-gray-100" data-testid="spot-list">
      {spots.map((spot) => {
        const selected = spot.id === selectedId;
        return (
          <li key={spot.id} ref={selected ? selectedRef : undefined}>
            <button
              type="button"
              onClick={() => onSelect(spot)}
              aria-current={selected}
              className={`flex w-full items-start justify-between gap-3 px-4 py-3 text-left hover:bg-gray-50 ${
                selected ? "bg-blue-50" : ""
              }`}
            >
              <span className="min-w-0">
                <span className="block truncate font-medium" data-testid="spot-name">
                  {spot.name}
                </span>
                <span className="block truncate text-xs text-gray-500">
                  {spot.category}
                  {spot.address ? `・${spot.address}` : ""}
                </span>
              </span>
              <span className="shrink-0 text-sm tabular-nums text-gray-600">{formatDistance(spot.distanceMeters)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
