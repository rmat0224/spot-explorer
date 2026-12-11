import type { Client } from "openapi-fetch";
import type { FetchAddress } from "@/hooks/use-center-address";
import { api } from "./api/client";
import type { paths } from "./api/schema";

/**
 * 逆ジオコーディング API を呼ぶ関数を作る。エラーは { code } を持つ例外にする（ADR-0003）。
 * 通信自体の失敗は API_UNAVAILABLE、中断は受け取った例外をそのまま投げる（検索と同じ。search-spots.ts）
 */
export const createFetchAddress =
  (client: Client<paths>): FetchAddress =>
  async ({ lat, lng }, signal) => {
    const result = await client
      .GET("/geocode/reverse", { params: { query: { lat, lng } }, signal })
      .catch((error: unknown) => {
        if (signal.aborted) throw error;
        throw Object.assign(new Error("住所の API に接続できません"), { code: "API_UNAVAILABLE", cause: error });
      });
    if (!result.data) {
      throw Object.assign(new Error("住所の取得に失敗しました"), {
        code: result.error?.code ?? "API_UNAVAILABLE",
        // 問い合わせ時に運営がログを引くための参照 ID（ADR-0003）
        referenceId: result.error?.referenceId,
      });
    }
    return result.data.address;
  };

export const fetchAddress = createFetchAddress(api);
