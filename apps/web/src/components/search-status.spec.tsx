// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { messages } from "@/lib/messages";
import { SearchStatusMessage } from "./search-status";

const base = { count: 0, truncated: false, maxResults: 100, radiusKm: 10, onWiden: () => undefined };

describe("SearchStatusMessage（検索の状態）", () => {
  it("API のエラーは、メッセージ・エラーコード・参照 ID を表示する（ADR-0003）", () => {
    render(<SearchStatusMessage {...base} status="error" errorCode="INTERNAL_ERROR" errorReferenceId="ref-9" />);

    const alert = screen.getByRole("alert").textContent ?? "";
    expect(alert).toContain(messages.errors.INTERNAL_ERROR);
    expect(alert).toContain(messages.ui.errorDetail("INTERNAL_ERROR", "ref-9"));
  });

  it("参照 ID のコピーボタンで、参照 ID をクリップボードに書き込む", () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<SearchStatusMessage {...base} status="error" errorCode="INTERNAL_ERROR" errorReferenceId="ref-9" />);

    fireEvent.click(screen.getByRole("button", { name: messages.ui.copy }));

    expect(writeText).toHaveBeenCalledWith("ref-9");
  });

  it("通信自体の失敗（参照 ID がない）は、メッセージとエラーコードだけを表示し、コピーボタンを出さない", () => {
    render(<SearchStatusMessage {...base} status="error" errorCode="API_UNAVAILABLE" />);

    expect(screen.getByRole("alert").textContent).toContain(messages.ui.errorDetail("API_UNAVAILABLE", undefined));
    expect(screen.queryByRole("button", { name: messages.ui.copy })).toBeNull();
  });
});
