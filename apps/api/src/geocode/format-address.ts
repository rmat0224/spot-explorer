/** Nominatim の address（addressdetails=1）。使わない項目も含め、任意のキーが来得る */
export type NominatimAddress = Record<string, string | undefined>;

// JIS X 0401 の都道府県コード順（ISO 3166-2:JP の JP-01〜JP-47 と同じ番号）
const PREFECTURES = [
  '北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県', '茨城県', '栃木県', '群馬県',
  '埼玉県', '千葉県', '東京都', '神奈川県', '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県',
  '岐阜県', '静岡県', '愛知県', '三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県',
  '鳥取県', '島根県', '岡山県', '広島県', '山口県', '徳島県', '香川県', '愛媛県', '高知県', '福岡県',
  '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県',
];

const prefectureOf = (address: NominatimAddress): string | undefined => {
  const code = /^JP-(\d{2})$/.exec(address['ISO3166-2-lvl4'] ?? '')?.[1];
  return (code ? PREFECTURES[Number(code) - 1] : undefined) ?? address.province;
};

/**
 * 表示用の住所を、住所の部品から組み立てる（ADR-0005）。
 * - 使う項目だけを列挙する。店舗名・道路名・番地などは列挙していないため使われない
 * - 文字列のパターン（「市」で終わる等）では判定しない
 * - 丁目・町名・小字は、最も細かい 1 つだけを使う（別の住所体系が混在するため）
 */
export const formatJapaneseAddress = (address: NominatimAddress): string | null => {
  const parts = [
    prefectureOf(address),
    address.county,
    address.city,
    address.town,
    address.village,
    address.suburb ?? address.city_district,
    address.neighbourhood ?? address.quarter ?? address.hamlet,
  ].filter((part): part is string => Boolean(part));

  return parts.length > 0 ? parts.join('') : null;
};
