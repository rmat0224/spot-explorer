import { DEFAULT_MAP_STYLE_URL, readApiUrl, readRuntimeConfig } from "./runtime-config";

describe("readRuntimeConfig（実行時の環境変数を読む）", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("MAP_STYLE_URL がなければ、既定の OpenFreeMap のスタイルを使う", () => {
    vi.stubEnv("MAP_STYLE_URL", "");

    expect(readRuntimeConfig().mapStyleUrl).toBe(DEFAULT_MAP_STYLE_URL);
  });

  it("呼び出したときの環境変数を読む（ビルドし直さずに切り替えられる）", () => {
    vi.stubEnv("MAP_STYLE_URL", "https://example.com/style-a.json");
    const a = readRuntimeConfig().mapStyleUrl;
    vi.stubEnv("MAP_STYLE_URL", "https://example.com/style-b.json");
    const b = readRuntimeConfig().mapStyleUrl;

    expect([a, b]).toEqual(["https://example.com/style-a.json", "https://example.com/style-b.json"]);
  });
});

describe("readApiUrl（中継先の API の URL）", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("API_URL がなければ、手元で起動した API（localhost:3001）を使う", () => {
    vi.stubEnv("API_URL", "");

    expect(readApiUrl()).toBe("http://localhost:3001");
  });

  it("API_URL を実行時に読む", () => {
    vi.stubEnv("API_URL", "http://api:3000");

    expect(readApiUrl()).toBe("http://api:3000");
  });
});
