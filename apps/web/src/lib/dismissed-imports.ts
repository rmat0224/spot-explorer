const KEY = "spot-explorer:dismissed-imports";
const MAX = 20;

/** 閉じた取り込み回の ID（同じ回の通知を再表示しないため。ADR-0003） */
export const loadDismissedImports = (): string[] => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
};

export const rememberDismissedImport = (referenceId: string): void => {
  const ids = loadDismissedImports().filter((id) => id !== referenceId);
  try {
    localStorage.setItem(KEY, JSON.stringify([...ids, referenceId].slice(-MAX)));
  } catch {
    // ストレージが無効・容量超過でも、次回もう一度表示されるだけなので無視する
  }
};
