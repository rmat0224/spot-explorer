import type { Client } from "openapi-fetch";
import type { SearchSpots } from "@/hooks/use-spot-search";
import { api } from "./api/client";
import type { paths } from "./api/schema";

/**
 * 検索 API を呼ぶ関数を作る。エラーは { code } を持つ例外にする（ADR-0003）。
 * - API がエラーを返したら、そのエラーコード
 * - 通信自体が失敗したら（オフライン・サーバー停止など）、API_UNAVAILABLE
 * - 中断は受け取った例外をそのまま投げる（検索の制御が無視する）
 */
export const createSearchSpots =
  (client: Client<paths>): SearchSpots =>
  async ({ center, radiusKm }, signal) => {
    const result = await client
      .GET("/spots", { params: { query: { lat: center.lat, lng: center.lng, radiusKm } }, signal })
      .catch((error: unknown) => {
        if (signal.aborted) throw error;
        throw Object.assign(new Error("検索 API に接続できません"), { code: "API_UNAVAILABLE", cause: error });
      });
    if (!result.data) {
      throw Object.assign(new Error("検索に失敗しました"), {
        code: result.error?.code ?? "API_UNAVAILABLE",
        // 問い合わせ時に運営がログを引くための参照 ID（ADR-0003）
        referenceId: result.error?.referenceId,
      });
    }
    return result.data;
  };

export const searchSpots = createSearchSpots(api);
