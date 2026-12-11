import { proxyToApi } from "./api-proxy";

const API_URL = "http://api.internal:3000";

describe("proxyToApi（ブラウザからの API 呼び出しを中継する）", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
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
});
