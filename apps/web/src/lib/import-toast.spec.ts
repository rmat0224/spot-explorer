import type { LatestImportResponse } from "./api/types";
import { decideImportToast } from "./import-toast";

const run = (over: Partial<LatestImportResponse>): LatestImportResponse => ({
  referenceId: "ref-1",
  status: "succeeded",
  errorCode: null,
  totalRows: 200,
  importedRows: 200,
  skippedRows: 0,
  startedAt: "2026-12-11T00:00:00.000Z",
  finishedAt: "2026-12-11T00:00:01.000Z",
  ...over,
});

describe("decideImportToast（取り込み結果の通知）", () => {
  it("成功の回は通知しない", () => {
    expect(decideImportToast(run({}), [])).toBeNull();
  });

  it("一部スキップの回は、件数を添えた警告（自動で消える）", () => {
    const toast = decideImportToast(run({ status: "partially_succeeded", importedRows: 197, skippedRows: 3 }), []);

    expect(toast).toMatchObject({ kind: "warning", persistent: false, referenceId: "ref-1" });
    expect(toast?.message).toContain("200 件中 3 件");
  });

  it("致命的エラーの回は、エラーコードを添えたエラー（閉じるまで残る）", () => {
    const toast = decideImportToast(
      run({ status: "failed", errorCode: "IMPORT_HEADER_INVALID", importedRows: 0 }),
      [],
    );

    expect(toast).toMatchObject({ kind: "error", persistent: true, code: "IMPORT_HEADER_INVALID", referenceId: "ref-1" });
  });

  it("閉じた回（ID が記録済み）は、再表示しない", () => {
    expect(decideImportToast(run({ status: "failed", errorCode: "IMPORT_UNEXPECTED" }), ["ref-1"])).toBeNull();
  });

  it("新しい回（再起動後）は、同じ内容でも再度表示する", () => {
    const toast = decideImportToast(
      run({ referenceId: "ref-2", status: "failed", errorCode: "IMPORT_UNEXPECTED" }),
      ["ref-1"],
    );

    expect(toast?.referenceId).toBe("ref-2");
  });
});
