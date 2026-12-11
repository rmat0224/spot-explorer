// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { useCenterAddress } from "@/hooks/use-center-address";
import { messages } from "@/lib/messages";
import { AddressBar } from "./address-bar";

vi.mock("@/hooks/use-center-address", () => ({ useCenterAddress: vi.fn() }));

const CENTER = { lat: 35.68, lng: 139.76 };
const showWith = (state: ReturnType<typeof useCenterAddress>) => {
  vi.mocked(useCenterAddress).mockReturnValue(state);
  render(<AddressBar center={CENTER} />);
  return screen.getByTestId("center-address").textContent ?? "";
};

describe("AddressBar（地図の中心の住所の表示）", () => {
  it("住所をまだ取得していないときは、取得中の文言", () => {
    expect(showWith({ status: "idle" })).toContain(messages.ui.addressLoading);
  });

  it("住所を取得できたら、その住所", () => {
    expect(showWith({ status: "success", address: "東京都千代田区丸の内一丁目" })).toContain("東京都千代田区丸の内一丁目");
  });

  it("住所がない地点は、住所なしの文言", () => {
    expect(showWith({ status: "success", address: null })).toContain(messages.ui.noAddress);
  });

  it("取得元の障害は、取得失敗の文言と理由を表示し、同じ文言を 2 回出さない", () => {
    const text = showWith({ status: "error", errorCode: "GEOCODE_UPSTREAM_UNAVAILABLE" });

    expect(text).toContain(messages.ui.addressFailed);
    expect(text).toContain(messages.errors.GEOCODE_UPSTREAM_UNAVAILABLE);
    expect(text.split(messages.ui.addressFailed)).toHaveLength(2);
  });

  it("読み上げは、取得できた住所だけにする（ドラッグ中の途中の住所や取得中の文言は読み上げない）", () => {
    showWith({ status: "loading", address: "東京都千代田区丸の内一丁目" });
    expect(screen.getByTestId("address-announcement").textContent).toBe("");
  });
});
