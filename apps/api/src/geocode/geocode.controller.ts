import { Controller, Get, Headers, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiHeader, ApiOkResponse, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ErrorResponse } from '../errors/error-response.dto.ts';
import { GeocodeService } from './geocode.service.ts';
import { ReverseGeocodeQuery, ReverseGeocodeResponse } from './reverse-geocode.dto.ts';

@Controller('geocode')
export class GeocodeController {
  constructor(private readonly geocode: GeocodeService) {}

  @Get('reverse')
  @ApiOperation({ summary: '逆ジオコーディング', description: '座標の住所を返す（地図中心の住所表示用）' })
  @ApiOkResponse({ type: ReverseGeocodeResponse })
  @ApiResponse({ status: 400, type: ErrorResponse, description: 'VALIDATION_FAILED' })
  @ApiResponse({ status: 409, type: ErrorResponse, description: 'GEOCODE_SUPERSEDED（より新しいリクエストに置き換えられた。エラーとして扱わない）' })
  @ApiResponse({ status: 502, type: ErrorResponse, description: 'GEOCODE_UPSTREAM_UNAVAILABLE' })
  @ApiResponse({ status: 504, type: ErrorResponse, description: 'GEOCODE_UPSTREAM_TIMEOUT' })
  @ApiResponse({ status: 499, type: ErrorResponse, description: 'REQUEST_FAILED（待機中に利用者が接続を切った。利用者には届かない）' })
  @ApiHeader({
    name: 'x-client-id',
    required: false,
    description: '利用者（ブラウザのタブ）ごとの ID。待機中のリクエストを置き換える単位。省略時はすべて同じ利用者として扱う',
  })
  reverse(
    @Query() query: ReverseGeocodeQuery,
    @Headers('x-client-id') clientId: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ReverseGeocodeResponse> {
    return this.geocode.reverse(query, toClientId(clientId), abortedWhenClosed(response));
  }
}

/** 応答を返し終える前に接続が切れたら中断する（Web の中継の時間切れ・タブを閉じた等） */
const abortedWhenClosed = (response: Response): AbortSignal => {
  const controller = new AbortController();
  response.once('close', () => {
    if (!response.writableFinished) controller.abort();
  });
  return controller.signal;
};

/** 利用者の ID は任意の文字列のため、長さと文字種を制限する */
const toClientId = (value: string | undefined): string =>
  value && /^[\w-]{1,64}$/.test(value) ? value : 'anonymous';
