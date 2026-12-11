import { proxyToApi } from "./api-proxy";

const API_URL = "http://api.internal:3000";

describe("proxyToApi（ブラウザからの API 呼び出しを中継する）", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("許可したパスは、クエリごと API へ中継し、ステータスと本文をそのまま返す", async () => {
    fetchMock.mockResolvedValue(Response.json({ items: [], truncated: false }, { status: 200 }));

    const res = await proxyToApi(new Request("http://web/api/spots?lat=35&lng=139&radiusKm=10"), ["spots"], {
      apiUrl: API_URL,
      fetch: fetchMock,
    });

    expect(String(fetchMock.mock.calls[0]![0])).toBe(`${API_URL}/spots?lat=35&lng=139&radiusKm=10`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ items: [], truncated: false });
  });

  it("API のエラーレスポンスも、ステータスと本文をそのまま返す", async () => {
    const body = { code: "VALIDATION_FAILED", message: "不正", referenceId: "r" };
    fetchMock.mockResolvedValue(Response.json(body, { status: 400 }));

    const res = await proxyToApi(new Request("http://web/api/geocode/reverse?lat="), ["geocode", "reverse"], {
      apiUrl: API_URL,
      fetch: fetchMock,
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual(body);
  });

  it("許可していないパス（Swagger など）は中継せず、404 と NOT_FOUND を返す", async () => {
    const res = await proxyToApi(new Request("http://web/api/api/docs"), ["api", "docs"], {
      apiUrl: API_URL,
      fetch: fetchMock,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ code: "NOT_FOUND", referenceId: expect.any(String) });
  });

  it("API に接続できなければ、502 と API_UNAVAILABLE を共通形式で返す", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    const res = await proxyToApi(new Request("http://web/api/spots"), ["spots"], {
      apiUrl: API_URL,
      fetch: fetchMock,
    });

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({
      code: "API_UNAVAILABLE",
      message: expect.any(String),
      referenceId: expect.any(String),
    });
  });

  it("API に接続できないときは、画面に返す参照 ID と同じ値をログに出す", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    const res = await proxyToApi(new Request("http://web/api/spots"), ["spots"], { apiUrl: API_URL, fetch: fetchMock });

    const { referenceId } = (await res.json()) as { referenceId: string };
    const logged = vi.mocked(console.error).mock.calls.map((args) => args.map(String).join(" ")).join("\n");
    expect(logged).toContain(referenceId);
  });

  it("利用者が通信を中断したときは、障害として記録しない", async () => {
    const controller = new AbortController();
    fetchMock.mockImplementation(async () => {
      controller.abort();
      throw new DOMException("aborted", "AbortError");
    });

    const res = await proxyToApi(new Request("http://web/api/spots", { signal: controller.signal }), ["spots"], {
      apiUrl: API_URL,
      fetch: fetchMock,
    });

    expect(console.error).not.toHaveBeenCalled();
    expect(res.status).toBe(499);
  });

  it("API が時間内に応答しなければ、504 と API_TIMEOUT を返す", async () => {
    fetchMock.mockRejectedValue(new DOMException("timeout", "TimeoutError"));

    const res = await proxyToApi(new Request("http://web/api/spots"), ["spots"], { apiUrl: API_URL, fetch: fetchMock });

    expect(res.status).toBe(504);
    expect(await res.json()).toMatchObject({ code: "API_TIMEOUT" });
  });

  it("API への中継には時間の上限があり、超えたら 504 と API_TIMEOUT を返す", async () => {
    // API が応答せず、中断されるまで待ち続ける
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );

    const res = await proxyToApi(new Request("http://web/api/spots"), ["spots"], {
      apiUrl: API_URL,
      fetch: fetchMock,
      timeoutMs: 20,
    });

    expect(res.status).toBe(504);
    expect(await res.json()).toMatchObject({ code: "API_TIMEOUT" });
  });

  it("利用者の ID（x-client-id）を API へ引き継ぐ", async () => {
    fetchMock.mockResolvedValue(Response.json({}));

    await proxyToApi(
      new Request("http://web/api/geocode/reverse?lat=35&lng=139", { headers: { "x-client-id": "tab-1" } }),
      ["geocode", "reverse"],
      { apiUrl: API_URL, fetch: fetchMock },
    );

    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).get("x-client-id")).toBe("tab-1");
  });

  it("利用者の ID がないリクエストでは、x-client-id を付けない（\"null\" などを送らない）", async () => {
    fetchMock.mockResolvedValue(Response.json({}));

    await proxyToApi(new Request("http://web/api/geocode/reverse?lat=35&lng=139"), ["geocode", "reverse"], {
      apiUrl: API_URL,
      fetch: fetchMock,
    });

    const headers = new Headers(fetchMock.mock.calls[0]![1]?.headers);
    expect(headers.has("x-client-id")).toBe(false);
    expect(headers.get("accept")).toBe("application/json");
  });

  it("API の Content-Type をそのまま返し、ない場合は application/json とする", async () => {
    fetchMock.mockResolvedValueOnce(new Response("ok", { headers: { "content-type": "text/plain; charset=utf-8" } }));
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    const call = () => proxyToApi(new Request("http://web/api/spots"), ["spots"], { apiUrl: API_URL, fetch: fetchMock });

    expect((await call()).headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect((await call()).headers.get("content-type")).toBe("application/json");
  });
});
