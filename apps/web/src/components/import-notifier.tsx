"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api/client";
import { loadDismissedImports, rememberDismissedImport } from "@/lib/dismissed-imports";
import { decideImportToast } from "@/lib/import-toast";
import { messages } from "@/lib/messages";

/**
 * 起動時の取り込み結果を、画面を開いたときにトーストで知らせる（ADR-0003）。
 * 取り込みは起動時にしか走らないため、取得は 1 回だけ（ポーリングしない）。
 */
export function ImportNotifier() {
  useEffect(() => {
    const controller = new AbortController();
    void api.GET("/imports/latest", { signal: controller.signal }).then(({ data }) => {
      if (!data) return;
      const notice = decideImportToast(data, loadDismissedImports());
      if (!notice) return;

      const dismiss = () => rememberDismissedImport(notice.referenceId);
      const description = [notice.code && `エラーコード: ${notice.code}`, `${messages.ui.referenceId}: ${notice.referenceId}`]
        .filter(Boolean)
        .join(" ／ ");
      const show = notice.kind === "error" ? toast.error : toast.warning;
      show(notice.message, {
        id: notice.referenceId,
        description,
        duration: notice.persistent ? Number.POSITIVE_INFINITY : 8_000,
        action: {
          label: messages.ui.copy,
          onClick: () => {
            void navigator.clipboard?.writeText(notice.referenceId).then(() => toast.success(messages.ui.copied));
          },
        },
        onDismiss: dismiss,
        onAutoClose: dismiss,
      });
    });
    return () => controller.abort();
  }, []);

  return null;
}
