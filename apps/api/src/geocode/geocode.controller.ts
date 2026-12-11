import { Controller, Get, Headers, Query } from '@nestjs/common';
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
  @ApiHeader({
    name: 'x-client-id',
    required: false,
    description: '利用者（ブラウザのタブ）ごとの ID。待機中のリクエストを置き換える単位。省略時はすべて同じ利用者として扱う',
  })
  reverse(
    @Query() query: ReverseGeocodeQuery,
    @Headers('x-client-id') clientId?: string,
  ): Promise<ReverseGeocodeResponse> {
    return this.geocode.reverse(query, toClientId(clientId));
  }
}

/** 利用者の ID は任意の文字列のため、長さと文字種を制限する */
const toClientId = (value: string | undefined): string =>
  value && /^[\w-]{1,64}$/.test(value) ? value : 'anonymous';
