import { HttpStatus, type INestApplication, ValidationPipe } from '@nestjs/common';
import { SwaggerModule } from '@nestjs/swagger';
import type { ValidationError } from 'class-validator';
import { AllExceptionsFilter } from './errors/all-exceptions.filter.ts';
import { AppException } from './errors/app-exception.ts';
import { ErrorCode } from './errors/error-codes.ts';
import { buildOpenApiDocument } from './openapi/document.ts';

const describe = (errors: ValidationError[]): string =>
  errors.flatMap((error) => Object.values(error.constraints ?? {})).join(' / ');

/** 本番とテストで共通のアプリ設定（入力検証・エラー形式・Swagger） */
export const configureApp = (app: INestApplication): void => {
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      exceptionFactory: (errors) =>
        new AppException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, describe(errors)),
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  // Swagger UI は開発環境でのみ公開する（ADR-0006）
  if (process.env.SWAGGER_ENABLED === 'true') {
    const document = buildOpenApiDocument(app);
    SwaggerModule.setup('api/docs', app, document);
  }
};
