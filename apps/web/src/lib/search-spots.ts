import type { SearchSpots } from "@/hooks/use-spot-search";
import { api } from "./api/client";

/** 検索 API を呼ぶ。エラーは { code } を持つ例外にする */
export const searchSpots: SearchSpots = async ({ center, radiusKm }, signal) => {
  const { data, error } = await api.GET("/spots", {
    params: { query: { lat: center.lat, lng: center.lng, radiusKm } },
    signal,
  });
  if (!data) throw Object.assign(new Error("検索に失敗しました"), { code: error?.code ?? "API_UNAVAILABLE" });
  return data;
};
