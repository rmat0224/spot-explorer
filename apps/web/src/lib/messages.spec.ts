import { errorMessage, messages } from "./messages";

describe("errorMessage", () => {
  it("エラーコードから、画面に出す文言を引ける", () => {
    expect(errorMessage("VALIDATION_FAILED")).toBe(messages.errors.VALIDATION_FAILED);
    expect(errorMessage("GEOCODE_UPSTREAM_TIMEOUT")).toBe(messages.errors.GEOCODE_UPSTREAM_TIMEOUT);
  });

  it("Web 側で発生するコード（API に接続できない）の文言も引ける", () => {
    expect(errorMessage("API_UNAVAILABLE")).toBe(messages.errors.API_UNAVAILABLE);
    expect(errorMessage("API_TIMEOUT")).toBe(messages.errors.API_TIMEOUT);
  });

  it("未知のエラーコードには、汎用の文言を返す", () => {
    expect(errorMessage("SOMETHING_NEW")).toBe(messages.errors.fallback);
  });
});
