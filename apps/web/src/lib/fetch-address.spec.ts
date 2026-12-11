import createClient from "openapi-fetch";
import type { paths } from "./api/schema";
import { createFetchAddress } from "./fetch-address";

const CENTER = { lat: 35.68, lng: 139.76 };

describe("fetchAddress（逆ジオコーディング API の呼び出し）", () => {
  const setup = (fetch: typeof globalThis.fetch) =>
    createFetchAddress(createClient<paths>({ baseUrl: "http://web.test/api", fetch }));

  it("中心の座標を、逆ジオコーディング API（/geocode/reverse）のクエリとして送る", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json({ address: null, lat: 35.68, lng: 139.76 }));

    await createFetchAddress(createClient<paths>({ baseUrl: "http://web.test/api", fetch }))(
      CENTER,
      new AbortController().signal,
    );

    const url = new URL((fetch.mock.calls[0]![0] as Request).url);
    expect(url.pathname).toBe("/api/geocode/reverse");
    expect(Object.fromEntries(url.searchParams)).toEqual({ lat: "35.68", lng: "139.76" });
  });

  it("成功したら、住所を返す", async () => {
    const fetchAddress = setup(async () => Response.json({ address: "東京都千代田区丸の内一丁目", lat: 35.68, lng: 139.76 }));

    await expect(fetchAddress(CENTER, new AbortController().signal)).resolves.toBe("東京都千代田区丸の内一丁目");
  });

  it("住所がない地点は null を返す", async () => {
    const fetchAddress = setup(async () => Response.json({ address: null, lat: 35.68, lng: 139.76 }));

    await expect(fetchAddress(CENTER, new AbortController().signal)).resolves.toBeNull();
  });

  it("API がエラーを返したら、そのエラーコードを持つ例外にする", async () => {
    const fetchAddress = setup(async () =>
      Response.json({ code: "GEOCODE_SUPERSEDED", message: "x", referenceId: "r" }, { status: 409 }),
    );

    await expect(fetchAddress(CENTER, new AbortController().signal)).rejects.toMatchObject({
      code: "GEOCODE_SUPERSEDED",
      // 問い合わせ時に運営がログを引くための参照 ID（ADR-0003。検索と同じ）
      referenceId: "r",
    });
  });

  it("通信自体が失敗したら（オフラインなど）、API_UNAVAILABLE の例外にする", async () => {
    const fetchAddress = setup(async () => {
      throw new TypeError("Failed to fetch");
    });

    await expect(fetchAddress(CENTER, new AbortController().signal)).rejects.toMatchObject({
      code: "API_UNAVAILABLE",
    });
  });
});
