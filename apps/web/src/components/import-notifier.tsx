"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api/client";
import { loadDismissedImports, rememberDismissedImport } from "@/lib/dismissed-imports";
import { decideImportToast } from "@/lib/import-toast";
import { messages } from "@/lib/messages";

/** 参照 ID をクリップボードにコピーし、結果を知らせる（クリップボードは HTTPS か localhost でのみ使える） */
const copyReferenceId = (referenceId: string): void => {
  const clipboard = typeof navigator === "undefined" ? undefined : navigator.clipboard;
  if (!clipboard) {
    toast.error(messages.ui.copyFailed);
    return;
  }
  clipboard.writeText(referenceId).then(
    () => toast.success(messages.ui.copied),
    () => toast.error(messages.ui.copyFailed),
  );
};

/**
 * 起動時の取り込み結果を、画面を開いたときにトーストで知らせる（ADR-0003）。
 * 取り込みは起動時にしか走らないため、取得は 1 回だけ（ポーリングしない）。
 */
export function ImportNotifier() {
  useEffect(() => {
    const controller = new AbortController();
    void api
      .GET("/imports/latest", { signal: controller.signal })
      .then(({ data }) => {
        if (!data) return;
        const notice = decideImportToast(data, loadDismissedImports());
        if (!notice) return;

        const dismiss = () => rememberDismissedImport(notice.referenceId);
        const show = notice.kind === "error" ? toast.error : toast.warning;
        show(notice.message, {
          id: notice.referenceId,
          description: messages.ui.importDetail(notice.code, notice.referenceId),
          duration: notice.persistent ? Number.POSITIVE_INFINITY : 8_000,
          action: { label: messages.ui.copy, onClick: () => copyReferenceId(notice.referenceId) },
          onDismiss: dismiss,
          onAutoClose: dismiss,
        });
      })
      // 取得の失敗（API の停止・アンマウントによる中断）では通知しない。
      // 取り込み結果は付加的な情報で、API の失敗は検索側で表示される
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  return null;
}
