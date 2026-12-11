---
name: review-pr
description: PR 番号を受け取り、PR を取得してレビューし、インラインコメントと総評コメント（リンク集）を GitHub に投稿する。確実な指摘は自動で投稿し、判断が割れるものだけユーザーに確認する。指摘が無ければ LGTM を投稿する。
argument-hint: "<PR番号> [--dry-run]"
disable-model-invocation: true
allowed-tools: Bash(gh pr view:*), Bash(gh api user --jq .login), Bash(gh api --method GET repos/{owner}/{repo}/pulls/:*), Bash(gh api --method POST repos/{owner}/{repo}/pulls/:*), Bash(gh api --method POST repos/{owner}/{repo}/issues/:*), Bash(git fetch:*), Bash(git show:*), Read, Write, Grep, Glob, AskUserQuestion
---

# /review-pr

引数: `$ARGUMENTS`

PR をレビューし、インラインコメント（実装エージェント向け）と総評コメント（人間向けのリンク集）の 2 段階で GitHub に投稿する。

## 前提となる運用

- 実装はクラウド側の Claude セッションが担当し、PR もそこから作られる。ローカルには PR のブランチが無い前提で動く。
- 投稿したコメントは **実装担当のエージェントが読んで修正する**。人間向けの感想ではなく、そのまま作業指示として使える書き方にする。

## GitHub への操作の範囲

- GitHub に対して行うのは、PR 情報の読み取り（GET）と、レビュー・PR コメントの投稿（POST）だけ。
- `gh api` は必ず `gh api --method GET ...` / `gh api --method POST ...` の形で、`--method` をパスより前に 1 回だけ書く。`{owner}` / `{repo}` は書き換えずにそのまま使う（gh が自動で埋める。許可の照合もこの形で行う）。
- `PUT` / `PATCH` / `DELETE`、PR のマージ・クローズ、ラベルやレビュアーの変更、既存のコメントの編集・削除はしない。
- 上の形に合わないコマンドは確認が入る。その場合は形を直して実行し直す。

## 1. 引数チェック

- `$ARGUMENTS` から PR 番号（正の整数、先頭の `#` は除去）と `--dry-run` フラグを取り出す。
- PR 番号が無い・数字でない場合は、次を表示して終了する:
  `使い方: /review-pr <PR番号> [--dry-run]`

## 2. PR を取得する

次を実行する（`N` は PR 番号）。互いに独立なので並列でよい。

```bash
gh pr view N --json number,title,body,author,state,isDraft,headRefOid,baseRefName,url,files
gh api --method GET repos/{owner}/{repo}/pulls/N/files --paginate
gh api user --jq .login
gh api --method GET repos/{owner}/{repo}/pulls/N/comments --paginate
gh api --method GET repos/{owner}/{repo}/pulls/N/reviews --paginate
```

- 差分はファイル単位で `pulls/N/files` の `patch` から読む（`gh pr diff` で丸ごと読むと、ロックファイルなどで中身が膨れる）。
  - `pnpm-lock.yaml` などのロックファイル、画像（`*.ico` `*.png` など）、`patch` の無いバイナリは読まない。
  - 大きくて `patch` が省略されているファイルは、下の `git show FETCH_HEAD:<path>` で読む。
- `state` が `CLOSED` / `MERGED` の場合は、続行するかを AskUserQuestion で聞く（`--dry-run` のときは聞かずに続行する）。
- 既存のレビューコメントと同じ内容の指摘は出さない（未解決のまま残っているものは、総評で「未対応」として触れてよい）。
- 差分の前後の文脈が必要なときは、作業ツリーを変えずに読む:

  ```bash
  git fetch origin pull/N/head
  git show FETCH_HEAD:<path>
  ```

  `git checkout` / `git switch` / `git reset` はしない。

## 3. レビューする

変更されたファイルを中心に、次の観点で見る。推測ではなく、コードを読んで確かめた指摘だけを残す。

1. **正しさ**: バグ、境界値、null/undefined、エラー処理、非同期の扱い、トランザクション、競合。
2. **プロジェクトの決定事項**: 関係する ADR を読んで、反していないかを見る。
   - `docs/decisions/0001-design-principles.md`（設計方針）
   - `docs/decisions/0003-errors-and-notification.md` と `docs/error-codes.md`（エラー形式・エラーコード）
   - `docs/decisions/0006-tech-stack-and-dev-foundation.md`（技術選定・コーディング規約・スマートフォン対応）
   - `docs/decisions/0007-i18n.md`（多言語化）
   - その他、変更内容に関係する `docs/decisions/*.md`
3. **テスト**: `docs/construction/test-list.md` の該当項目に対応するテストが追加・更新されているか。作業単位は `docs/construction/work-units.md` を参照。
4. **セキュリティ**: 秘密情報のコミット、入力検証の漏れ、インジェクション。
5. **CI**: `pnpm lint` / `pnpm typecheck` / `pnpm test` / `scripts/smoke.sh` を壊しそうな変更。
6. **PR の説明との食い違い**: 説明に書いてあるのに実装されていない、またはその逆。

## 4. 指摘を分類して書く

各指摘に次の 2 つを付ける。

- **ラベル**: 実装エージェントがどう動けばよいかで分ける。これはコメント本文の先頭に付ける印で、GitHub の PR ラベルは使わない。

  | ラベル | 意味 | 実装エージェントの対応 |
  |---|---|---|
  | `must` | 直さないとマージできない | 必ず直す |
  | `should` | 直すべき | 原則直す。直さないなら理由を返信する |
  | `q` | 意図の確認 | コードは触らず、返信で答える |
  | `imo` | 好みや別案の提案（設計・書き方についての意見） | 任意。採用しないなら返信は一言でよい |
  | `nit` | 細かい点（表記・命名・整形など、迷う余地のない小さな問題） | 任意 |

- **確度**: `確実`（コードと ADR から一意に言える） / `判断が要る`（設計判断や仕様の解釈が割れる、意図が読めない）

コメント本文の書き方（実装エージェントが読む前提）:

- 先頭に `[must]` / `[should]` / `[q]` / `[imo]` / `[nit]` を付ける。
- 1 コメントにつき論点は 1 つ。
- 「問題 → 理由 → 直し方」の順に日本語で書く。直し方は **何をどう変えれば完了か** が分かるように具体的に書く。「検討してください」のような曖昧な書き方はしない。
- 根拠が ADR やテストリストにあるときは、そのパスを示す（例: `docs/decisions/0003-errors-and-notification.md` の「決定」）。
- 直し方が数行で済むときは ```` ```suggestion ```` ブロックを使う。
- `q` は「何を答えてほしいか」を箇条書きで示し、コードの変更は求めない。
- `imo` と `nit` には「（対応任意）」と書き添える。

## 5. 判断が要るものだけ確認する

- **確度が `確実` の指摘は確認せずに投稿対象にする。**
- **確度が `判断が要る` の指摘** は、AskUserQuestion で聞く。1 件につき 1 問とし、1 回の AskUserQuestion で最大 4 問までまとめる（多ければ複数回に分ける）。質問文には、ファイル:行、指摘の要約、判断が割れる理由を入れる。選択肢:
  - 投稿する（付けたラベルのまま）
  - 質問の形にして投稿する（ラベルを `[q]` にして、実装エージェントに意図の説明を求める）
  - 投稿しない
  - 選択肢以外の回答が来たら、その内容を反映して指摘を書き直す
- **レビューの種別（event）**:
  - PR の作者が `gh api user` のログインと同じ場合は、GitHub の制約で `COMMENT` に固定する（質問しない）。クラウド側の実装は自分のアカウントで PR を作るので、通常はこれになる。
  - それ以外の場合、`must` があれば `REQUEST_CHANGES`、無ければ `COMMENT` を既定にする。`APPROVE` にするかどうかは必ずユーザーに聞く。
- 指摘が 1 件も無い場合は、確認せずに `LGTM` とだけ書いた総評コメントを投稿する（手順 6 の ① は省き、② の本文を `LGTM` にする）。PR の作者が自分以外のときだけ、あわせて `APPROVE` のレビューも付けるかを聞く。

## 6. 投稿する

2 段階で投稿する。

- **① インラインコメント**: 実装エージェント向け。指摘の本体。1 つのレビューとしてまとめて投稿する。
- **② 総評コメント**: 人間向け。PR の会話欄に普通のコメントとして投稿する。要点と、各インラインコメントへのリンク集を載せる。人間はこれだけ読めば要点を拾える。

### ① インラインコメントを投稿する

1. コメントを付ける行が、そのファイルの `patch` のハンクの範囲内（新しい側の行番号）にあるかを確かめる。範囲外の指摘はインラインにせず、② の「差分外の指摘」に回す。
2. スクラッチパッドのディレクトリに `review.json` を書く。レビュー本文は短くして、総評は ② に任せる:

   ```json
   {
     "commit_id": "<headRefOid>",
     "event": "COMMENT",
     "body": "インラインコメント <件数> 件。総評とリンク集はこの後の PR コメントを参照。",
     "comments": [
       { "path": "apps/api/src/foo.ts", "line": 42, "side": "RIGHT", "body": "[must] ..." },
       { "path": "apps/api/src/bar.ts", "start_line": 10, "start_side": "RIGHT", "line": 14, "side": "RIGHT", "body": "[should] ..." }
     ]
   }
   ```

3. `--dry-run` でなければ投稿する:

   ```bash
   gh api --method POST repos/{owner}/{repo}/pulls/N/reviews --input <review.json のパス>
   ```

   - `422`（行が差分の範囲外など）で失敗したら、全コメントの `line` / `start_line` を各ファイルの `patch` のハンクと照らし直し、範囲外のものを ② の「差分外の指摘」に移して 1 回だけ再送する。原因が特定できない場合は、全コメントを ② に移し、`comments` を空にして再送する。それでも失敗したら、エラーの内容をそのままユーザーに伝えて止める（② も投稿しない）。
   - インラインにできる指摘が 0 件で、event が `COMMENT` のときは ① を省き、② だけ投稿する。

4. 投稿したレビューのコメントを取得し、各コメントの URL（`html_url`）を控える:

   ```bash
   gh api --method GET repos/{owner}/{repo}/pulls/N/reviews/<レスポンスの id>/comments --paginate
   ```

   `path`・`line`・`body` の 3 つで ① の指摘と突き合わせる（同じ行に複数のコメントがあっても区別できるように）。

### ② 総評コメントを投稿する

1. スクラッチパッドのディレクトリに `summary.json`（`{"body": "<総評本文>"}`）を書く。総評本文の構成:

   ```markdown
   ## レビュー結果
   <総評を 1〜3 行。人間が読んで要点が分かるように、must と q があればそれに触れる>

   | must | should | q | imo | nit |
   |---|---|---|---|---|
   | 1 | 2 | 1 | 0 | 1 |

   ## 対応チェックリスト
   - [ ] [must] [`path:line`](<インラインコメントの URL>) 要約
   - [ ] [should] [`path:line`](<URL>) 要約
   - [ ] [q] [`path:line`](<URL>) 要約（返信で回答）
   - [ ] [imo] [`path:line`](<URL>) 要約（対応任意）
   - [ ] [nit] [`path:line`](<URL>) 要約（対応任意）

   詳細と直し方は、各リンク先のインラインコメントに書いてある。

   ## 差分外の指摘
   <インラインにできなかった指摘を、コメント本文の書き方（手順 4）どおりに書く。無ければこの見出しごと省く>
   ```

   - チェックリストは must → should → q → imo → nit の順に並べ、実装エージェントが上から順に対応できるようにする。
   - 差分外の指摘もチェックリストに載せる（リンクは付けず `path:line` だけ）。

2. 投稿する:

   ```bash
   gh api --method POST repos/{owner}/{repo}/issues/N/comments --input <summary.json のパス>
   ```

   失敗した場合は、① はもう投稿済みなので止めずに、エラーの内容と総評本文をユーザーに見せる（手で貼れるように）。

### --dry-run のとき

① と ② のどちらも投稿しない。`review.json` と総評本文を表示して終了する。インラインコメントはまだ作られていないので、リンクは付けず `path:line` のままでよい。指摘が 0 件なら「`LGTM` を投稿する予定」とだけ表示する。

## 7. 報告する

短く返す:

- 総評コメントの URL（② のレスポンスの `html_url`）と、レビューの種別（event）
- 件数（must / should / q / imo / nit）
- 投稿しなかった指摘があれば、その一覧と理由
