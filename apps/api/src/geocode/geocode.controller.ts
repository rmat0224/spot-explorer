import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiResponse } from '@nestjs/swagger';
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
  reverse(@Query() query: ReverseGeocodeQuery): Promise<ReverseGeocodeResponse> {
    return this.geocode.reverse(query);
  }
}
