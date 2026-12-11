import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.ts';
import { configureApp } from './bootstrap.ts';
import { ImportService } from './import/import.service.ts';

// 起動順序: マイグレーション（DataSource の初期化時）→ 取り込み → 待ち受け開始（ADR-0002）
// 取り込みが終わるまで待ち受けを始めないため、取り込み途中のデータで検索に応答することはない。
const app = await NestFactory.create(AppModule);
app.enableShutdownHooks();
configureApp(app);

await app.get(ImportService).run(process.env.SEED_CSV_PATH ?? 'data/spots.csv');

await app.listen(process.env.PORT ?? 3000);
