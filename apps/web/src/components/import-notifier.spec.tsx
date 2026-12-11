// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Toaster, toast } from "sonner";
import { api } from "@/lib/api/client";
import type { LatestImportResponse } from "@/lib/api/types";
import { loadDismissedImports } from "@/lib/dismissed-imports";
import { messages } from "@/lib/messages";
import { ImportNotifier } from "./import-notifier";

vi.mock("@/lib/api/client", () => ({ api: { GET: vi.fn() } }));

const failedRun: LatestImportResponse = {
  referenceId: "ref-123",
  status: "failed",
  errorCode: "IMPORT_HEADER_INVALID",
  totalRows: 0,
  importedRows: 0,
  skippedRows: 0,
  startedAt: "2026-12-11T00:00:00.000Z",
  finishedAt: "2026-12-11T00:00:01.000Z",
};

const respondWith = (data: LatestImportResponse) =>
  vi.mocked(api.GET).mockResolvedValue({ data, error: undefined, response: new Response() } as never);

const renderNotifier = async () => {
  render(
    <>
      <Toaster closeButton />
      <ImportNotifier />
    </>,
  );
  // 取得とトーストの表示を待つ
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
};

describe("ImportNotifier（取り込み結果のトースト）", () => {
  beforeEach(() => {
    localStorage.clear();
    // sonner が使う matchMedia（jsdom にはない）
    window.matchMedia ??= vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }) as unknown as typeof window.matchMedia;
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    // sonner はトーストをモジュール内で保持するため、テストごとに消す（次のテストに残さない）
    await act(async () => {
      toast.dismiss();
      await new Promise((resolve) => setTimeout(resolve, 500));
    });
  });

  it("致命的エラーの回は、メッセージ・エラーコード・参照 ID を表示し、文言はすべて文言モジュールから引く", async () => {
    respondWith(failedRun);

    await renderNotifier();

    // 理由（エラーコードの文言）を含めた本文を、文言モジュールから組み立てる
    expect(
      await screen.findByText(messages.ui.importFailed(messages.errors.IMPORT_HEADER_INVALID)),
    ).toBeTruthy();
    expect(screen.getByText(messages.ui.errorDetail("IMPORT_HEADER_INVALID", "ref-123"))).toBeTruthy();
  });

  it("コピーボタンを押すと、参照 ID をクリップボードに書き込む", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    respondWith(failedRun);
    await renderNotifier();

    fireEvent.click(await screen.findByRole("button", { name: messages.ui.copy }));

    expect(writeText).toHaveBeenCalledWith("ref-123");
  });

  it("クリップボードを使えない環境（HTTP 接続など）では、コピーできなかったことを知らせる", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    respondWith(failedRun);
    await renderNotifier();

    fireEvent.click(await screen.findByRole("button", { name: messages.ui.copy }));

    expect(await screen.findByText(messages.ui.copyFailed)).toBeTruthy();
  });

  it("閉じるボタンを押すと、その回の参照 ID を記録する", async () => {
    respondWith(failedRun);
    await renderNotifier();

    fireEvent.click(await screen.findByRole("button", { name: /close/i }));

    await vi.waitFor(() => expect(loadDismissedImports()).toEqual(["ref-123"]));
  });

  it("記録済みの回は、トーストを出さない", async () => {
    localStorage.setItem("spot-explorer:dismissed-imports", JSON.stringify(["ref-123"]));
    respondWith(failedRun);

    await renderNotifier();

    expect(screen.queryByText(/最新データの取り込みに失敗しました/)).toBeNull();
  });

  it("取得に失敗しても（API の停止・中断）、例外を外に出さない", async () => {
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    vi.mocked(api.GET).mockRejectedValue(new TypeError("Failed to fetch"));

    await renderNotifier();
    await new Promise((resolve) => setTimeout(resolve, 0));

    process.off("unhandledRejection", unhandled);
    expect(unhandled).not.toHaveBeenCalled();
  });
});
