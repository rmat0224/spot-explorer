import createClient from "openapi-fetch";
import type { paths } from "./schema";

/** ブラウザから API を呼ぶクライアント。Next.js の /api/* が API へ中継する（同一オリジン） */
export const api = createClient<paths>({ baseUrl: "/api" });
