"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { LatLng } from "@/lib/geo";
import { type GeolocationErrorCode, locate } from "@/lib/geolocation";
import { messages } from "@/lib/messages";

type Props = { onLocated: (center: LatLng) => void };

/** 現在地へ移動するボタン。押したときだけ位置情報の許可を求める（ADR-0004） */
export function CurrentLocationButton({ onLocated }: Props) {
  const [locating, setLocating] = useState(false);

  const handleClick = async () => {
    setLocating(true);
    try {
      onLocated(await locate(typeof navigator === "undefined" ? undefined : navigator.geolocation));
    } catch (error) {
      const code = (error as { code?: GeolocationErrorCode }).code ?? "GEO_POSITION_UNAVAILABLE";
      toast.error(messages.ui.geolocation[code]);
    } finally {
      setLocating(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={locating}
      aria-label={messages.ui.currentLocation}
      title={messages.ui.currentLocation}
      className="rounded-md bg-white px-3 py-2 text-sm font-medium shadow hover:bg-gray-50 disabled:opacity-60"
    >
      {locating ? messages.ui.locating : `◎ ${messages.ui.currentLocation}`}
    </button>
  );
}
