// @vitest-environment jsdom
import { loadDismissedImports, rememberDismissedImport } from "./dismissed-imports";

describe("閉じた取り込み回の記録（localStorage）", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("閉じた回の ID を記録し、読み出せる", () => {
    rememberDismissedImport("ref-1");
    rememberDismissedImport("ref-2");

    expect(loadDismissedImports()).toEqual(["ref-1", "ref-2"]);
  });

  it("同じ ID は重複して記録しない", () => {
    rememberDismissedImport("ref-1");
    rememberDismissedImport("ref-1");

    expect(loadDismissedImports()).toEqual(["ref-1"]);
  });

  it("記録は新しい 20 件までにする", () => {
    for (let i = 1; i <= 25; i++) rememberDismissedImport(`ref-${i}`);

    expect(loadDismissedImports()).toHaveLength(20);
    expect(loadDismissedImports()[0]).toBe("ref-6");
  });

  it("壊れた値が保存されていても、空として扱う", () => {
    localStorage.setItem("spot-explorer:dismissed-imports", "{壊れた");

    expect(loadDismissedImports()).toEqual([]);
  });

  it("記録できない環境（ストレージ無効・容量超過）でも、例外を外に出さない", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError");
    });

    expect(() => rememberDismissedImport("ref-1")).not.toThrow();
    vi.restoreAllMocks();
  });
});
