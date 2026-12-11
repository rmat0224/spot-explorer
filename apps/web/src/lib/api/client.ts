import createClient from "openapi-fetch";
import type { paths } from "./schema";

/**
 * 利用者（ブラウザのタブ）ごとの ID。逆ジオコーディングの待機中のリクエストを、利用者ごとに置き換えるために使う（ADR-0005）。
 * 個人を特定する情報は含まない（ページを開くたびに作る乱数）。
 */
const clientId = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : "anonymous";

/** ブラウザから API を呼ぶクライアント。Next.js の /api/* が API へ中継する（同一オリジン） */
export const api = createClient<paths>({ baseUrl: "/api", headers: { "x-client-id": clientId } });
