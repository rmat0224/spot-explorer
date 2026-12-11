import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, Max, Min } from 'class-validator';

export const MAX_RESULTS = 100;

export class SearchSpotsQuery {
  @ApiProperty({ description: '検索の中心の緯度', minimum: -90, maximum: 90, example: 35.681236 })
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'lat は数値で指定してください' })
  @Min(-90, { message: 'lat は -90 以上で指定してください' })
  @Max(90, { message: 'lat は 90 以下で指定してください' })
  lat: number;

  @ApiProperty({ description: '検索の中心の経度', minimum: -180, maximum: 180, example: 139.767125 })
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'lng は数値で指定してください' })
  @Min(-180, { message: 'lng は -180 以上で指定してください' })
  @Max(180, { message: 'lng は 180 以下で指定してください' })
  lng: number;

  @ApiProperty({ description: '検索の半径（km）', minimum: 1, maximum: 300, example: 10 })
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'radiusKm は数値で指定してください' })
  @Min(1, { message: 'radiusKm は 1 以上で指定してください' })
  @Max(300, { message: 'radiusKm は 300 以下で指定してください' })
  radiusKm: number;
}

export class SpotResult {
  @ApiProperty({ format: 'uuid', description: '取り込みのたびに変わる（ADR-0002）' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  category: string;

  @ApiProperty({ type: String, nullable: true })
  address: string | null;

  @ApiProperty()
  lat: number;

  @ApiProperty()
  lng: number;

  @ApiProperty({ description: '検索の中心からの距離（メートル。球体モデル）' })
  distanceMeters: number;
}

export class SearchSpotsResponse {
  @ApiProperty({ type: [SpotResult], description: `距離の近い順。最大 ${MAX_RESULTS} 件` })
  items: SpotResult[];

  @ApiProperty({ description: `円内に ${MAX_RESULTS} 件を超えるスポットがあり、結果を打ち切った場合は true` })
  truncated: boolean;
}
