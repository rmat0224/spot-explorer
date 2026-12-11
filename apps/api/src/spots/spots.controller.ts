import { Controller, Get, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { ErrorResponse } from '../errors/error-response.dto.ts';
import { SearchSpotsQuery, SearchSpotsResponse } from './search-spots.dto.ts';
import { SpotsService } from './spots.service.ts';

@Controller('spots')
export class SpotsController {
  constructor(private readonly spots: SpotsService) {}

  @Get()
  @ApiOperation({ summary: '半径検索', description: '中心から半径 N km 以内のスポットを、距離の近い順に返す' })
  @ApiOkResponse({ type: SearchSpotsResponse })
  @ApiBadRequestResponse({ type: ErrorResponse, description: 'VALIDATION_FAILED' })
  search(@Query() query: SearchSpotsQuery): Promise<SearchSpotsResponse> {
    return this.spots.search(query);
  }
}
