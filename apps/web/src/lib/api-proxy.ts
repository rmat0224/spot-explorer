import type { ErrorResponse, WebErrorCode } from "./api/types";
import { errorMessage } from "./messages";

// 中継するのは画面が使う API だけ（Swagger などは中継しない）
const ALLOWED_PATHS = new Set(["spots", "geocode/reverse", "imports/latest"]);

type Options = { apiUrl: string; fetch: typeof fetch };

const errorResponse = (status: number, code: ErrorResponse["code"] | WebErrorCode): Response =>
  Response.json({ code, message: errorMessage(code), referenceId: crypto.randomUUID() }, { status });

/**
 * ブラウザからの API 呼び出しを、API サーバーへ中継する。
 * 同一オリジンにすることで CORS の設定を不要にし、API の接続先は実行時の環境変数で決める。
 */
export const proxyToApi = async (request: Request, segments: string[], options: Options): Promise<Response> => {
  const path = segments.join("/");
  if (!ALLOWED_PATHS.has(path)) return errorResponse(404, "NOT_FOUND");

  const { search } = new URL(request.url);
  let upstream: Response;
  try {
    upstream = await options.fetch(`${options.apiUrl}/${path}${search}`, {
      headers: { accept: "application/json" },
      signal: request.signal,
    });
  } catch (error) {
    console.error(`API に接続できません: ${path}`, error);
    return errorResponse(502, "API_UNAVAILABLE");
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" },
  });
};
