import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HealthController } from './health/health.controller.ts';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      // 接続先は起動時に環境変数から読む（テストではコンテナの接続先を渡す）
      useFactory: () => ({
        type: 'postgres',
        url: process.env.DATABASE_URL,
      }),
    }),
  ],
  controllers: [HealthController],
})
export class AppModule {}
