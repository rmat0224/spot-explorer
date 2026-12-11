import { toast } from "sonner";
import { messages } from "./messages";

/**
 * 参照 ID をクリップボードにコピーし、結果をトーストで知らせる（ADR-0003 の決定 5）。
 * クリップボードは HTTPS か localhost でのみ使えるため、使えないときはその旨を知らせる。
 */
export const copyReferenceId = (referenceId: string): void => {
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
