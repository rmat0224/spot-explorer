import { cacheKey, roundCoordinate } from './coordinate-key.ts';

describe('roundCoordinate', () => {
  it('座標を小数第 4 位で丸める', () => {
    expect(roundCoordinate(35.681236)).toBe(35.6812);
    expect(roundCoordinate(139.767155)).toBe(139.7672);
  });

  it('負の座標でも、正の座標と同じく絶対値で四捨五入する', () => {
    expect(roundCoordinate(-35.12345)).toBe(-35.1235);
    expect(roundCoordinate(-35.12344)).toBe(-35.1234);
  });

  it('0 にとても近い座標（指数表記になる数）でも NaN にならない', () => {
    expect(roundCoordinate(0.0000001)).toBe(0);
    expect(roundCoordinate(-0.0000001)).toBe(0);
    expect(roundCoordinate(0.00005)).toBe(0.0001);
  });

  it('浮動小数点の誤差で丸めが崩れない（1.00005 は 1.0001）', () => {
    expect(roundCoordinate(1.00005)).toBe(1.0001);
    expect(roundCoordinate(139.76715)).toBe(139.7672);
  });
});

describe('cacheKey', () => {
  it('取得元 + 丸めた座標 + 言語で構成される', () => {
    expect(cacheKey({ provider: 'nominatim', lat: 35.681236, lng: 139.767125, language: 'ja' })).toBe(
      'nominatim:35.6812,139.7671:ja',
    );
  });

  it('0 にとても近い座標でも、数値のキーになる', () => {
    expect(cacheKey({ provider: 'nominatim', lat: 0.0000001, lng: -0.0000001, language: 'ja' })).toBe(
      'nominatim:0.0000,0.0000:ja',
    );
  });

  it('丸めた結果が同じ座標は、同じキーになる', () => {
    const a = cacheKey({ provider: 'nominatim', lat: 35.68121, lng: 139.76711, language: 'ja' });
    const b = cacheKey({ provider: 'nominatim', lat: 35.68124, lng: 139.76714, language: 'ja' });

    expect(a).toBe(b);
  });

  it('取得元や言語が違えば、別のキーになる', () => {
    const base = { lat: 35.68, lng: 139.76 };

    expect(cacheKey({ ...base, provider: 'nominatim', language: 'ja' })).not.toBe(
      cacheKey({ ...base, provider: 'other', language: 'ja' }),
    );
    expect(cacheKey({ ...base, provider: 'nominatim', language: 'ja' })).not.toBe(
      cacheKey({ ...base, provider: 'nominatim', language: 'en' }),
    );
  });
});
