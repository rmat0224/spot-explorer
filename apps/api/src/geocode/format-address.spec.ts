import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { formatJapaneseAddress, type NominatimAddress } from './format-address.ts';

const fixture = (name: string): NominatimAddress | undefined =>
  (JSON.parse(readFileSync(join(import.meta.dirname, `../../test/fixtures/nominatim/${name}.json`), 'utf-8')) as {
    address?: NominatimAddress;
  }).address;

describe('formatJapaneseAddress（Nominatim の実際の応答から組み立てる）', () => {
  it.each([
    ['tokyo-station', '東京都千代田区丸の内一丁目', '都道府県の項目がなくてもコードから引ける。road（エレベーター;2階）が混ざらない。町名と丁目の両方があるとき丁目だけを使う'],
    ['machida', '東京都町田市原町田六丁目', '23 区以外の東京都でも都道府県を補える。hamlet より neighbourhood を優先する'],
    ['kyoto-station', '京都府京都市下京区東塩小路町', '政令市の区（suburb）が市の後に入る。駅名・番地が混ざらない'],
    ['osaka-kita', '大阪府大阪市北区梅田三丁目', '広場の名前（square）・道路名が混ざらない'],
    // quarter（中富良野西一線北）は北海道の農村部の区画による地区名。町名と重複して見えるが、
    // 文字列の判定で削ることはしない（ADR-0005）
    ['farm-tomita', '北海道空知郡中富良野町中富良野西一線北', '郡が入る。振興局・地方名が入らない'],
    ['yokkaichi', '三重県四日市市安島一丁目', '名前に「市」を含む市でも崩れない。店舗名（shop）が混ざらない'],
    ['ichikawa', '千葉県市川市八幡一丁目', '施設名（amenity）・番地が混ざらない'],
    ['koriyama', '福島県郡山市駅前二丁目', 'quarter（字燧田）と neighbourhood（駅前二丁目）が別体系でも、細かい 1 つだけを使う'],
    ['tokyo-bay', '千葉県浦安市', '海上でも近くの市区町村をそのまま表示する'],
  ])('%s → %s（%s）', (name, expected) => {
    expect(formatJapaneseAddress(fixture(name)!)).toBe(expected);
  });

  // 実装は呼ばない。沖合を住所なし（null）にする処理は NominatimGeocoder のテストで確かめる
  it('（フィクスチャの前提）沖合の実際の応答には address がない', () => {
    expect(fixture('offshore')).toBeUndefined();
  });

  it('都道府県コードがなければ province を使う', () => {
    expect(formatJapaneseAddress({ province: '三重県', city: '四日市市' })).toBe('三重県四日市市');
  });

  it('使える項目が 1 つもなければ null', () => {
    expect(formatJapaneseAddress({ shop: '店', road: '道', country: '日本' })).toBeNull();
  });
});
