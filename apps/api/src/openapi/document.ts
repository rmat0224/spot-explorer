import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { ErrorResponse } from '../errors/error-response.dto.ts';

/** OpenAPI の定義。API の約束の唯一の情報源で、フロントの型はここから生成する（ADR-0006） */
export const buildOpenApiDocument = (app: INestApplication): OpenAPIObject =>
  SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Spot Explorer API')
      .setDescription('スポットの半径検索と、地図中心の住所表示のための API')
      .setVersion('1.0.0')
      .build(),
    { extraModels: [ErrorResponse] },
  );
