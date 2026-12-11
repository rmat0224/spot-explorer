import type { ErrorCode } from "./api/types";

/**
 * 画面の文言（ADR-0007）。多言語化する場合は、このモジュールを言語ごとに差し替える。
 * エラーの文言はコードから引く。API にコードが増えると、ここに文言を足すまで型チェックが通らない。
 */
export const messages = {
  ui: {
    title: "Spot Explorer",
    radius: "検索半径",
    searching: "検索中…",
    resultCount: (count: number) => `${count} 件`,
    noResults: "この範囲にスポットはありません",
    widenRadius: (radius: string) => `半径を ${radius} に広げる`,
    truncated: (max: number) => `近い順に ${max} 件を表示しています（範囲内にさらにスポットがあります）`,
    searchFailed: "検索に失敗しました",
    mapUnavailable: "地図を表示できません（ネットワークや広告ブロッカーの影響の可能性があります）。検索とリストは利用できます",
    openList: (count: number) => `リストを開く（${count} 件）`,
    closeList: "リストを閉じる",
    centerAddress: "地図の中心",
    addressLoading: "住所を取得中…",
    noAddress: "住所を取得できない地点です",
    addressFailed: "住所を取得できませんでした",
    currentLocation: "現在地",
    locating: "現在地を取得中…",
    geolocation: {
      GEO_PERMISSION_DENIED: "位置情報の利用が許可されていません。ブラウザの設定を確認してください",
      GEO_POSITION_UNAVAILABLE: "現在地を取得できませんでした",
      GEO_TIMEOUT: "現在地の取得が時間切れになりました",
      GEO_UNSUPPORTED: "このブラウザは位置情報に対応していません",
    },
    importPartial: (total: number, skipped: number) =>
      `データ ${total} 件中 ${skipped} 件を取り込めませんでした（不正な行をスキップしました）`,
    importFailed: (reason: string) =>
      `最新データの取り込みに失敗しました（${reason}）。前回取り込んだデータがあれば、そのデータを表示しています`,
    errorCode: "エラーコード",
    referenceId: "参照 ID",
    /** エラーの詳細（エラーコードと参照 ID）。参照 ID がない（通信自体の失敗）ときはエラーコードだけ */
    errorDetail: (code: string | undefined, referenceId: string | undefined) =>
      [code && `エラーコード: ${code}`, referenceId && `参照 ID: ${referenceId}`].filter(Boolean).join(" ／ "),
    copyFailed: "コピーできませんでした。参照 ID を手で控えてください",
    copy: "コピー",
    copied: "コピーしました",
  },
  errors: {
    IMPORT_FILE_UNREADABLE: "データファイルを読み込めませんでした",
    IMPORT_HEADER_INVALID: "データファイルの列が想定と異なります",
    IMPORT_CSV_MALFORMED: "データファイルの書式が不正です",
    IMPORT_NO_VALID_ROWS: "データファイルに取り込める行がありませんでした",
    IMPORT_UNEXPECTED: "データの取り込み中に想定外のエラーが発生しました",
    ROW_COLUMN_MISMATCH: "列数が不正な行がありました",
    ROW_REQUIRED_MISSING: "必須項目が空の行がありました",
    ROW_NOT_A_NUMBER: "緯度・経度が数値でない行がありました",
    ROW_LAT_OUT_OF_RANGE: "緯度が範囲外の行がありました",
    ROW_LNG_OUT_OF_RANGE: "経度が範囲外の行がありました",
    ROW_DUPLICATE_IN_FILE: "重複した行がありました",
    ROW_INVALID_CHARACTER: "使用できない文字を含む行がありました",
    VALIDATION_FAILED: "入力が不正です",
    NOT_FOUND: "見つかりませんでした",
    REQUEST_FAILED: "リクエストを処理できませんでした",
    INTERNAL_ERROR: "サーバーでエラーが発生しました",
    GEOCODE_SUPERSEDED: "より新しい住所の取得に置き換えられました",
    GEOCODE_UPSTREAM_UNAVAILABLE: "住所の取得元でエラーが発生しました",
    GEOCODE_UPSTREAM_TIMEOUT: "住所の取得が時間切れになりました",
    API_UNAVAILABLE: "サーバーに接続できませんでした",
    API_TIMEOUT: "サーバーの応答が時間切れになりました",
    fallback: "エラーが発生しました",
  } satisfies Record<ErrorCode, string> & { fallback: string },
} as const;

/** エラーコードから画面の文言を引く。未知のコードには汎用の文言を返す */
export const errorMessage = (code: string): string =>
  (messages.errors as Record<string, string>)[code] ?? messages.errors.fallback;
