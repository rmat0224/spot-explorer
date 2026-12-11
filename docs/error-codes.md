# エラーコード一覧

エラーコードは安定した識別子です。一度公開したコードは変更・再利用しません（文言は変更可）。
エラーレスポンスの形式は [ADR-0003](decisions/0003-errors-and-notification.md) を参照してください。

## 取り込み（致命的: 取り込みを中止し、既存データを維持）

| コード | 意味 |
|---|---|
| `IMPORT_FILE_UNREADABLE` | ファイルが存在しない、または読み込めない（文字コード不正を含む） |
| `IMPORT_CSV_MALFORMED` | CSV の書式が不正（閉じていないクォートなど）。以降の行を区切れないため、行単位でスキップできない |
| `IMPORT_HEADER_INVALID` | ヘッダーが想定と一致しない |
| `IMPORT_NO_VALID_ROWS` | 有効な行が1件もない |
| `IMPORT_UNEXPECTED` | 想定外のエラー |

## 取り込み（行単位: その行をスキップ）

| コード | 意味 |
|---|---|
| `ROW_COLUMN_MISMATCH` | 列数がヘッダーと一致しない |
| `ROW_REQUIRED_MISSING` | 必須項目（name, category, lat, long）が空 |
| `ROW_NOT_A_NUMBER` | 緯度・経度が数値でない |
| `ROW_LAT_OUT_OF_RANGE` | 緯度が -90〜90 の範囲外 |
| `ROW_LNG_OUT_OF_RANGE` | 経度が -180〜180 の範囲外 |
| `ROW_INVALID_CHARACTER` | 値に NUL 文字（U+0000）を含む。データベースに保存できない |
| `ROW_DUPLICATE_IN_FILE` | 先行する行と同一内容（前後の空白を除いた全列一致）。最初の行は取り込まれる |

## API

| コード | 意味 |
|---|---|
| `VALIDATION_FAILED` | リクエストのパラメータが不正（半径の範囲外、座標の形式不正など） |
| `NOT_FOUND` | 指定したパス・リソースが存在しない |
| `REQUEST_FAILED` | 400・404 以外の 4xx（権限・メソッド違いなど）。文言は固定。逆ジオコーディングの待機中に利用者が接続を切った場合も 499 でこのコードになる（利用者には届かない） |
| `INTERNAL_ERROR` | 想定外のエラー。詳細はレスポンスに含めず、参照 ID でログを引く |
| `GEOCODE_SUPERSEDED` | 呼び出し上限の待機中に、より新しいリクエストで置き換えられた。フロントはエラーとして扱わず破棄する |
| `GEOCODE_UPSTREAM_UNAVAILABLE` | 逆ジオコーディングの取得元がエラーを返した、または接続できない |
| `GEOCODE_UPSTREAM_TIMEOUT` | 逆ジオコーディングの取得元が時間内に応答しない |

住所が存在しない地点（海上など）はエラーではなく、正常レスポンスで住所なしとして返す。

## Web（API の中継）

ブラウザからの `/api/*` を API へ中継する Web 側で発生するコード。

| コード | 意味 |
|---|---|
| `API_UNAVAILABLE` | Web から API に接続できない |

（その他は実装時に追加）
