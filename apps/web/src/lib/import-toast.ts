import type { LatestImportResponse } from "./api/types";
import { errorMessage, messages } from "./messages";

export type ImportToast = {
  kind: "warning" | "error";
  /** 閉じるまで残すか（致命的エラーのみ） */
  persistent: boolean;
  message: string;
  code?: string;
  referenceId: string;
};

/**
 * 取り込み結果の通知の内容を決める（ADR-0003）。
 * 一部スキップは警告（自動で消える）、致命的エラーはエラー（閉じるまで残る）。成功と、閉じた回は通知しない。
 */
export const decideImportToast = (latest: LatestImportResponse, dismissedIds: string[]): ImportToast | null => {
  if (latest.status === "succeeded" || dismissedIds.includes(latest.referenceId)) return null;

  if (latest.status === "partially_succeeded") {
    return {
      kind: "warning",
      persistent: false,
      message: messages.ui.importPartial(latest.totalRows, latest.skippedRows),
      referenceId: latest.referenceId,
    };
  }

  const code = latest.errorCode ?? "IMPORT_UNEXPECTED";
  return {
    kind: "error",
    persistent: true,
    message: messages.ui.importFailed(errorMessage(code)),
    code,
    referenceId: latest.referenceId,
  };
};
