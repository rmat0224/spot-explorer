import { HttpStatus, Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { AppException } from '../errors/app-exception.ts';
import { ErrorCode } from '../errors/error-codes.ts';
import { cacheKey, roundCoordinate } from './coordinate-key.ts';
import { GEOCODE_CACHE, type GeocodeCache } from './geocode-cache.ts';
import { LatestOnlyGate, RequestAbortedError, SupersededError } from './latest-only-gate.ts';
import type { ReverseGeocodeResponse } from './reverse-geocode.dto.ts';
import {
  REVERSE_GEOCODER,
  type ReverseGeocoder,
  UpstreamTimeoutError,
  UpstreamUnavailableError,
} from './reverse-geocoder.ts';

// 言語は明示する（暗黙の言語推定によるキャッシュ汚染を防ぐ。ADR-0005 / ADR-0007）
const LANGUAGE = 'ja';

@Injectable()
export class GeocodeService implements OnModuleDestroy {
  private readonly logger = new Logger(GeocodeService.name);
  private readonly gate: LatestOnlyGate;

  constructor(
    @Inject(REVERSE_GEOCODER) private readonly geocoder: ReverseGeocoder,
    @Inject(GEOCODE_CACHE) private readonly cache: GeocodeCache,
  ) {
    this.gate = new LatestOnlyGate(geocoder.minIntervalMs);
  }

  onModuleDestroy(): void {
    this.gate.dispose();
  }

  /**
   * キャッシュを先に確認し、当たらなければ呼び出し間隔を守って取得元に問い合わせる。
   * clientId は、待機中のリクエストを置き換える単位（利用者ごと）。
   * signal は、利用者がリクエストを中断したこと（接続が切れた等）を知らせる。待機中なら取得元に送らずに終える
   */
  async reverse(
    input: { lat: number; lng: number },
    clientId: string,
    signal?: AbortSignal,
  ): Promise<ReverseGeocodeResponse> {
    const lat = roundCoordinate(input.lat);
    const lng = roundCoordinate(input.lng);
    const key = cacheKey({ provider: this.geocoder.id, lat, lng, language: LANGUAGE });

    const cached = await this.cache.get(key);
    if (cached) return { address: cached.address, lat, lng };

    const address = await this.gate
      .run(clientId, () => this.geocoder.reverse({ lat, lng, language: LANGUAGE }), signal)
      .catch((error: unknown) => {
        throw toAppException(error);
      });
    // 「住所なし」も結果としてキャッシュする。エラーはキャッシュしない。
    // キャッシュは高速化のためのものなので、保存に失敗しても取得できた住所は返す（座標はログに出さない）
    await this.cache.set(key, address, this.geocoder.cacheTtlMs).catch((error: unknown) => {
      this.logger.error('住所のキャッシュへの保存に失敗', error instanceof Error ? error.stack : String(error));
    });
    return { address, lat, lng };
  }
}

// 利用者が中断したリクエストの応答（利用者には届かない。nginx の慣習に合わせる。Web の中継と同じ）
const CLIENT_CLOSED_REQUEST = 499 as HttpStatus;

const toAppException = (error: unknown): unknown => {
  if (error instanceof RequestAbortedError) {
    return new AppException(CLIENT_CLOSED_REQUEST, ErrorCode.REQUEST_FAILED, error.message);
  }
  if (error instanceof SupersededError) {
    return new AppException(HttpStatus.CONFLICT, ErrorCode.GEOCODE_SUPERSEDED, error.message);
  }
  if (error instanceof UpstreamTimeoutError) {
    return new AppException(HttpStatus.GATEWAY_TIMEOUT, ErrorCode.GEOCODE_UPSTREAM_TIMEOUT, '住所の取得が時間切れになりました');
  }
  if (error instanceof UpstreamUnavailableError) {
    return new AppException(HttpStatus.BAD_GATEWAY, ErrorCode.GEOCODE_UPSTREAM_UNAVAILABLE, '住所を取得できませんでした');
  }
  return error;
};
