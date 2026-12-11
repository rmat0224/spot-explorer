# Spot Explorer

地図上でスポットを半径検索し、地図中心の住所を表示する Web アプリケーション。

> 実装中です。各見出しは実装の進行に合わせて記述します。

## 環境構築

| 必要なもの | バージョン | 用途 |
|---|---|---|
| Docker（Docker Compose v2 を含む） | 最新版 | アプリ一式の起動 |
| Node.js | 24 系（`.node-version`） | 開発・テストを手元で行う場合のみ |
| pnpm | 10 系（`package.json` の `packageManager`。`corepack enable` で有効化） | 同上 |

API キーなどの設定は不要です。`.env` がなくても既定値で起動します。
値を変えたい場合のみ、`.env.example` を `.env` にコピーして編集してください。

## 実行手順

```bash
docker compose up
```

| URL | 内容 |
|---|---|
| http://localhost:3000 | 画面 |
| http://localhost:3001/health | API のヘルスチェック |
| http://localhost:3001/api/docs | API ドキュメント（Swagger UI。ブラウザから API を試せます） |

起動の確認を自動で行う場合は、スモークテストを実行します（全サービスが正常になるまで待ち、応答を確認します）。

```bash
bash scripts/smoke.sh
```

### 開発・テスト

```bash
corepack enable
pnpm install
pnpm lint        # ESLint
pnpm typecheck   # 型チェック
pnpm test        # 単体テスト + 結合テスト（Testcontainers で PostGIS を起動するため Docker が必要）
pnpm generate:api  # API の OpenAPI の定義と、フロントの型を生成する（API を変えたら実行してコミットする）
```

### 社内プロキシ等で追加の CA 証明書が必要な場合

Docker のビルド中に依存パッケージを取得できない場合は、CA 証明書をビルドのシークレット `extra_ca` として渡せます
（指定しなければ何もしません）。`docker-compose.override.yml` などで、各サービスの `build.secrets` に `extra_ca` を追加してください。

## 使用した主要ライブラリとその選定理由

[ADR-0006](docs/decisions/0006-tech-stack-and-dev-foundation.md) を参照。

## 実装時に特に工夫した点、および技術的な判断を行った箇所

設計方針: **将来の拡張は実装しない。ただし、拡張の差し込み口が安く用意できる場合に限り、それは用意する。**

判断の記録は [docs/decisions](docs/decisions/) にあります。

| ADR | 内容 |
|---|---|
| [0001](docs/decisions/0001-design-principles.md) | 設計方針と、原則が衝突したときの判断軸 |
| [0002](docs/decisions/0002-seed-import.md) | シードデータの取り込み |
| [0003](docs/decisions/0003-errors-and-notification.md) | エラー形式と通知 |
| [0004](docs/decisions/0004-search.md) | 周辺検索の仕様 |
| [0005](docs/decisions/0005-reverse-geocoding.md) | 地図中心の住所表示 |
| [0006](docs/decisions/0006-tech-stack-and-dev-foundation.md) | 技術選定と開発基盤 |
| [0007](docs/decisions/0007-i18n.md) | 多言語化の方針 |

実装の作業単位とテストリストは [docs/construction](docs/construction/) にあります。

### リポジトリのハッシュ方式

Git の SHA-256 形式を検討したが、Git クライアント（Fork 等）が対応しておらず開けないことを確認したため、
互換性を優先して既定の SHA-1 形式とした。評価者の環境でクローンできることを優先する（DevEx）。

## 前提と仮定

課題文から読み取れない点は、次の仮定を置いて進めました。

| 曖昧な点 | 今回の仮定 | 実務なら誰に何を確認するか |
|---|---|---|
| スポットの同一性 | 定義に依存しない作りにする（全件入れ替え） | データ提供元に、安定した ID を付与できるか確認する |
| データ件数（課題文 約500件 / 実データ 200件） | 数百件として扱う。検索は件数に依存しない作りにし、取り込みは件数増加に備えた最適化をしない（[ADR-0002](docs/decisions/0002-seed-import.md)） | 評価・本番で想定する件数規模を確認する |
| 取り込みエラーの通知先 | 画面の利用者 = 運用者とし、トーストで通知する | 通知を受けるべき担当者と手段を確認する |
| 認証 | なし | 利用者の範囲を確認する |
| 対応ブラウザ | 主要ブラウザの最新版 | サポート対象を確認する |
| デプロイ | 対象外（ローカルの Docker Compose で動作） | 運用環境を確認する |
| 同時利用者数 | 少数（逆ジオコーディングの待機枠を全利用者で共有しても問題にならない規模。[ADR-0005](docs/decisions/0005-reverse-geocoding.md)） | 想定する同時利用者数を確認する |
| 逆ジオコーディングの取得元 | 無料・キー不要の Nominatim 公開サーバーで足りる（1 秒 1 回まで） | 想定アクセス数と、有料 API または自前運用の予算を確認する |
| 地図タイルの可用性 | 無料・キー不要の OpenFreeMap で足りる（SLA なし。広告ブロッカーで表示されない場合あり） | 求められる可用性と、有料タイルの予算を確認する |

## AI との協業プロセス

## 時間が足りず実装を簡略化した箇所や、今後の改善点
