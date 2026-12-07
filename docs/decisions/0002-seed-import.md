# ADR-0002: シードデータの取り込み

- ステータス: 承認
- 日付: 2026-12-06

## 状況

提供 CSV（`name,category,lat,long,address`）を `docker-compose up` 時に自動投入する。
分析の結果、以下が判明した。

- 件数は 200 件（課題文の「約500件」と異なる）。評価時に差し替えられる可能性がある
- ID 列がなく、**スポットの同一性が課題文で定義されていない**
- 座標精度が行によって異なる（小数2〜6桁）
- 住所は市区町村までで、複数県にまたがる値（`静岡県/山梨県`）がある
- 列順は `lat,long`。PostGIS の `ST_MakePoint` は `(経度, 緯度)` の順で、取り違えの温床

## 決定

1. CSV は**データセットのスナップショット**として扱う。
   - ファイルのハッシュ値を `import_runs` に記録し、前回と同一なら取り込みを行わない
   - 異なる場合は、1トランザクションで全件を入れ替える
2. 主キーは DB で採番する UUID とし、CSV の内容から生成しない。
3. 同一性の定義は持たない（名前・座標をキーにしない）。
4. 不正な行はスキップし、理由を `import_errors` に記録する。
5. 次の場合は致命的エラーとして取り込みを中止し、既存データを維持する。
   - ファイルが読めない / ヘッダーが不正 / 有効行が0件 / 想定外の例外
6. **失敗の記録は、ロールバックされないよう別トランザクションで書く。**
7. ファイル内の重複行は後勝ちにせず、エラーとして記録する。
8. 住所は任意項目、カテゴリは文字列（正規化しない）とする。
9. 位置は `geography(Point, 4326)` で保持し、GiST インデックスを張る。

## 理由

- 名前をキーにすると同名の別施設（チェーン店・駅名など）が潰れる。
  座標をキーにすると精度のばらつきにより修正のたびに別物扱いになる。
  定義されていないものを推測で埋めると、それ自体がバグになる。
- 「`docker-compose up` 一発で動く」が明示要件のため、1行の不正で全体を止めない。

## トレードオフ / 今後

- スポットの ID は再投入をまたいで安定しない。
  ユーザーデータ（お気に入り・訪問記録など）がスポットを参照する機能を追加する場合は、
  **データ提供元の安定 ID（例: OpenStreetMap の node/way ID）を保持し、それをキーにした更新に切り替える。**

## データモデル（案）

```
spots         id(uuid), name, category, address(null可), location(geography), created_at
import_runs   id, file_checksum, status(succeeded|partially_succeeded|failed|skipped),
              total_rows, imported_rows, skipped_rows, started_at, finished_at
import_errors id, import_run_id(FK), row_number, raw_row, reason_code, message
```
