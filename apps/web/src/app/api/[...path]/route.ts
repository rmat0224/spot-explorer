import type { NextRequest } from "next/server";
import { proxyToApi } from "@/lib/api-proxy";
import { readApiUrl } from "@/lib/runtime-config";

/** /api/* を API サーバーへ中継する（接続先は実行時の環境変数 API_URL） */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/[...path]">): Promise<Response> {
  const { path } = await ctx.params;
  return proxyToApi(request, path, {
    apiUrl: readApiUrl(),
    fetch,
  });
}
