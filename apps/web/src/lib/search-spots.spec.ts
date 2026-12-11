import createClient from "openapi-fetch";
import type { paths } from "./api/schema";
import { createSearchSpots } from "./search-spots";

const CIRCLE = { center: { lat: 35.68, lng: 139.76 }, radiusKm: 10 };

describe("searchSpots（検索 API の呼び出し）", () => {
  const setup = (fetch: typeof globalThis.fetch) =>
    createSearchSpots(createClient<paths>({ baseUrl: "http://web.test/api", fetch }));

  it("中心と半径を、検索 API（/spots）のクエリとして送る", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json({ items: [], truncated: false }));

    await setup(fetch)(CIRCLE, new AbortController().signal);

    const url = new URL((fetch.mock.calls[0]![0] as Request).url);
    expect(url.pathname).toBe("/api/spots");
    expect(Object.fromEntries(url.searchParams)).toEqual({ lat: "35.68", lng: "139.76", radiusKm: "10" });
  });

  it("成功したら、API の検索結果（スポット・打ち切りの有無）を返す", async () => {
    const spot = { id: "a", name: "東京駅", category: "駅", address: null, lat: 35.68, lng: 139.76, distanceMeters: 0 };
    const search = setup(async () => Response.json({ items: [spot], truncated: true }));

    await expect(search(CIRCLE, new AbortController().signal)).resolves.toEqual({ items: [spot], truncated: true });
  });

  it("API がエラーを返したら、そのエラーコードを持つ例外にする", async () => {
    const search = setup(async () =>
      Response.json({ code: "VALIDATION_FAILED", message: "x", referenceId: "r" }, { status: 400 }),
    );

    await expect(search(CIRCLE, new AbortController().signal)).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      referenceId: "r",
    });
  });

  it("通信自体が失敗したら（オフラインなど）、API_UNAVAILABLE の例外にする", async () => {
    const search = setup(async () => {
      throw new TypeError("Failed to fetch");
    });

    await expect(search(CIRCLE, new AbortController().signal)).rejects.toMatchObject({ code: "API_UNAVAILABLE" });
  });

  it("中断されたときは、受け取った例外をそのまま投げる（検索の制御が無視する）", async () => {
    const controller = new AbortController();
    const abortError = new DOMException("aborted", "AbortError");
    const search = setup(async () => {
      controller.abort();
      throw abortError;
    });

    await expect(search(CIRCLE, controller.signal)).rejects.toBe(abortError);
  });
});
