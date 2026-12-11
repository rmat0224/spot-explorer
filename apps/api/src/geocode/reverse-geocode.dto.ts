import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, Max, Min } from 'class-validator';

export class ReverseGeocodeQuery {
  @ApiProperty({ minimum: -90, maximum: 90, example: 35.681236 })
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'lat は数値で指定してください' })
  @Min(-90, { message: 'lat は -90 以上で指定してください' })
  @Max(90, { message: 'lat は 90 以下で指定してください' })
  lat: number;

  @ApiProperty({ minimum: -180, maximum: 180, example: 139.767125 })
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'lng は数値で指定してください' })
  @Min(-180, { message: 'lng は -180 以上で指定してください' })
  @Max(180, { message: 'lng は 180 以下で指定してください' })
  lng: number;
}

export class ReverseGeocodeResponse {
  @ApiProperty({ type: String, nullable: true, description: '表示用の住所。住所がない地点（沖合など）は null' })
  address: string | null;

  @ApiProperty({ description: '丸めた緯度（小数第 4 位。キャッシュの単位）' })
  lat: number;

  @ApiProperty({ description: '丸めた経度（小数第 4 位。キャッシュの単位）' })
  lng: number;
}
