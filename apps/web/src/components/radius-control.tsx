"use client";

import { formatKilometers } from "@/lib/format";
import { messages } from "@/lib/messages";

export const RADIUS_PRESETS_KM = [1, 5, 10, 50, 100, 300] as const;
export const MIN_RADIUS_KM = 1;
export const MAX_RADIUS_KM = 300;

type Props = { radiusKm: number; onChange: (radiusKm: number) => void };

/** 検索半径（1〜300 km）。スライダーとプリセット（ADR-0004） */
export function RadiusControl({ radiusKm, onChange }: Props) {
  return (
    <div className="space-y-2">
      <label className="flex items-center justify-between text-sm font-medium" htmlFor="radius">
        <span>{messages.ui.radius}</span>
        <span className="tabular-nums">{formatKilometers(radiusKm)}</span>
      </label>
      <input
        id="radius"
        type="range"
        min={MIN_RADIUS_KM}
        max={MAX_RADIUS_KM}
        step={1}
        value={radiusKm}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full accent-blue-600"
      />
      <div className="flex flex-wrap gap-1">
        {RADIUS_PRESETS_KM.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onChange(preset)}
            aria-pressed={preset === radiusKm}
            className={`rounded-full border px-2.5 py-0.5 text-xs ${
              preset === radiusKm ? "border-blue-600 bg-blue-600 text-white" : "border-gray-300 hover:bg-gray-100"
            }`}
          >
            {formatKilometers(preset)}
          </button>
        ))}
      </div>
    </div>
  );
}
