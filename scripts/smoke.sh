#!/usr/bin/env bash
# クリーンな状態から docker compose up で DB / API / Web が起動し、
# それぞれが正常に応答することを確認するスモークテスト。
#   SMOKE_DOWN=1 を付けると、終了時にコンテナとボリュームを片付ける（CI 用）
set -euo pipefail

cd "$(dirname "$0")/.."

API_PORT="${API_PORT:-3001}"
WEB_PORT="${WEB_PORT:-3000}"

# 外部サービス（Nominatim）に依存しないよう、逆ジオコーディングはテスト用の取得元にする
export GEOCODER="${GEOCODER:-fixed}"

if [[ "${SMOKE_DOWN:-0}" == "1" ]]; then
  trap 'docker compose down -v --remove-orphans >/dev/null 2>&1 || true' EXIT
fi

echo "==> docker compose up（全サービスが healthy になるまで待つ）"
docker compose up -d --build --wait --wait-timeout 300

echo "==> API: GET /health"
body="$(curl -fsS "http://localhost:${API_PORT}/health")"
echo "    ${body}"
[[ "${body}" == '{"status":"ok","database":"ok"}' ]] || { echo "API の応答が想定と異なります"; exit 1; }

echo "==> API: GET /imports/latest（起動時にシードデータが取り込まれている）"
latest="$(curl -fsS "http://localhost:${API_PORT}/imports/latest")"
echo "    ${latest}"
[[ "${latest}" == *'"status":"succeeded"'* && "${latest}" == *'"importedRows":200'* ]] || { echo "シードデータの取り込み結果が想定と異なります"; exit 1; }

echo "==> API: GET /spots（東京駅から半径 10 km）"
spots="$(curl -fsS "http://localhost:${API_PORT}/spots?lat=35.681236&lng=139.767125&radiusKm=10")"
count="$(grep -o '"distanceMeters"' <<<"${spots}" | wc -l | tr -d ' ')"
echo "    ${count} 件"
[[ "${count}" == "13" ]] || { echo "検索結果の件数が想定（13 件）と異なります"; exit 1; }

echo "==> API: GET /geocode/reverse（2 回目はキャッシュから返る）"
for _ in 1 2; do
  geo="$(curl -fsS "http://localhost:${API_PORT}/geocode/reverse?lat=35.681236&lng=139.767125")"
  echo "    ${geo}"
  [[ "${geo}" == *'"address":"'* ]] || { echo "住所の応答が想定と異なります"; exit 1; }
done

echo "==> Web: GET /"
curl -fsS -o /dev/null "http://localhost:${WEB_PORT}/"
echo "    200 OK"

echo "==> スモークテスト成功"
