/** 逆ジオコーディングの取得元（ADR-0005）。差し替えとテストダブルのための境界 */
export type ReverseGeocoder = {
  /** キャッシュのキーに含める識別子 */
  readonly id: string;
  /** 呼び出し間隔の下限（取得元の利用方針による） */
  readonly minIntervalMs: number;
  /** 結果の保持期間（取得元の規約による） */
  readonly cacheTtlMs: number;
  /** 表示用の住所を返す。住所がない地点は null */
  reverse(input: { lat: number; lng: number; language: string }): Promise<string | null>;
};

/** NestJS で取得元を注入するための識別子（型は実行時に消えるため。ADR-0006） */
export const REVERSE_GEOCODER = Symbol('REVERSE_GEOCODER');

export class UpstreamUnavailableError extends Error {}
export class UpstreamTimeoutError extends Error {}
