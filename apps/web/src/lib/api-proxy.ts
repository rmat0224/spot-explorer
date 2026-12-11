import type { ErrorResponse, WebErrorCode } from "./api/types";
import { errorMessage } from "./messages";

// 中継するのは画面が使う API だけ（Swagger などは中継しない）
const ALLOWED_PATHS = new Set(["spots", "geocode/reverse", "imports/latest"]);
// 逆ジオコーディングは、取得元の呼び出し間隔の制御で待つことがあるため、余裕を持たせる
const DEFAULT_TIMEOUT_MS = 15_000;
// 中断したリクエストの応答（ブラウザには届かない。nginx の慣習に合わせる）
const CLIENT_CLOSED_REQUEST = 499;

type Options = { apiUrl: string; fetch: typeof fetch; timeoutMs?: number };

const errorResponse = (status: number, code: ErrorResponse["code"] | WebErrorCode, referenceId: string): Response =>
  Response.json({ code, message: errorMessage(code), referenceId }, { status });

const isTimeout = (error: unknown): boolean => error instanceof DOMException && error.name === "TimeoutError";

/**
 * ブラウザからの API 呼び出しを、API サーバーへ中継する。
 * 同一オリジンにすることで CORS の設定を不要にし、API の接続先は実行時の環境変数で決める。
 */
export const proxyToApi = async (request: Request, segments: string[], options: Options): Promise<Response> => {
  const path = segments.join("/");
  if (!ALLOWED_PATHS.has(path)) return errorResponse(404, "NOT_FOUND", crypto.randomUUID());

  const { search } = new URL(request.url);
  const headers = new Headers({ accept: "application/json" });
  const clientId = request.headers.get("x-client-id");
  if (clientId) headers.set("x-client-id", clientId);

  let upstream: Response;
  try {
    upstream = await options.fetch(`${options.apiUrl}/${path}${search}`, {
      headers,
      // 利用者の中断と、中継の時間の上限のどちらでも止める
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS)]),
    });
  } catch (error) {
    // 利用者が中断した（地図を動かして次の検索が始まった等）。障害ではないため記録しない
    if (request.signal.aborted) return new Response(null, { status: CLIENT_CLOSED_REQUEST });

    // 画面に返す参照 ID と同じ値をログに出す（問い合わせ時に運営がログを引けるように。ADR-0003）
    const referenceId = crypto.randomUUID();
    if (isTimeout(error)) {
      console.error(`API の応答が時間切れ: ${path} 参照ID=${referenceId}`, error);
      return errorResponse(504, "API_TIMEOUT", referenceId);
    }
    console.error(`API に接続できません: ${path} 参照ID=${referenceId}`, error);
    return errorResponse(502, "API_UNAVAILABLE", referenceId);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" },
  });
};
