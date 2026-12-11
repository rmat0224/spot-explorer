import type { FetchAddress } from "@/hooks/use-center-address";
import { api } from "./api/client";

/** 逆ジオコーディング API を呼ぶ。エラーは { code } を持つ例外にする */
export const fetchAddress: FetchAddress = async ({ lat, lng }, signal) => {
  const { data, error } = await api.GET("/geocode/reverse", { params: { query: { lat, lng } }, signal });
  if (!data) throw Object.assign(new Error("住所の取得に失敗しました"), { code: error?.code ?? "API_UNAVAILABLE" });
  return data.address;
};
