import { Transform } from 'class-transformer';

// 10 進数の表記のみを許可する（空文字・空白・指数表記・16 進数・Infinity などは不可）
export const DECIMAL = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;

/**
 * クエリの文字列を、10 進数の表記のときだけ数値に変換する。それ以外は NaN にして検証で弾く。
 * `@Type(() => Number)` は `Number('')` を 0 にするため使わない（空のクエリが 0 として通ってしまう）。
 */
export const ToDecimal = (): PropertyDecorator =>
  Transform(({ value }: { value: unknown }) => {
    if (typeof value === 'number') return value;
    return typeof value === 'string' && DECIMAL.test(value.trim()) ? Number(value) : Number.NaN;
  });
