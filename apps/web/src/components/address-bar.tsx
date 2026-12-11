"use client";

import { useCenterAddress } from "@/hooks/use-center-address";
import { copyReferenceId } from "@/lib/copy-reference-id";
import { fetchAddress } from "@/lib/fetch-address";
import type { LatLng } from "@/lib/geo";
import { errorMessage, messages } from "@/lib/messages";

type Props = { center: LatLng };

/** 地図の中心の住所（地図を動かしている間も更新する。ADR-0005） */
export function AddressBar({ center }: Props) {
  const { status, address, errorCode, errorReferenceId } = useCenterAddress(center, fetchAddress);

  const text =
    status === "error"
      ? `${messages.ui.addressFailed}（${errorMessage(errorCode ?? "fallback")}）`
      : address === undefined
        ? messages.ui.addressLoading
        : (address ?? messages.ui.noAddress);

  // 読み上げは、取得できた住所だけにする。ドラッグ中は約 1 秒ごとに住所が変わるため、
  // 表示をそのまま読み上げると途中の住所と「取得中」が交互に読まれてしまう
  const announcement = status === "success" ? (address ?? messages.ui.noAddress) : "";

  return (
    <div className="pointer-events-none absolute inset-x-3 top-3 flex justify-center md:justify-start">
      <p
        className="pointer-events-auto max-w-full truncate rounded-lg bg-white/95 px-3 py-2 text-sm shadow"
        data-testid="center-address"
      >
        <span className="mr-2 text-xs text-gray-500">{messages.ui.centerAddress}</span>
        <span className={status === "loading" ? "text-gray-500" : "font-medium"}>{text}</span>
        {/* 失敗したときは、エラーコードと参照 ID を出し、参照 ID はコピーできるようにする（ADR-0003。検索と同じ） */}
        {status === "error" && (
          <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-red-600">
            <span className="break-all whitespace-normal">{messages.ui.errorDetail(errorCode, errorReferenceId)}</span>
            {errorReferenceId && (
              <button
                type="button"
                onClick={() => copyReferenceId(errorReferenceId)}
                className="rounded border border-red-300 px-2 py-0.5 hover:bg-red-50"
              >
                {messages.ui.copy}
              </button>
            )}
          </span>
        )}
      </p>
      <span className="sr-only" aria-live="polite" data-testid="address-announcement">
        {announcement}
      </span>
    </div>
  );
}
