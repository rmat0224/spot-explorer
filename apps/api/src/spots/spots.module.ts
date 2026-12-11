import { Module } from '@nestjs/common';
import { SpotsController } from './spots.controller.ts';
import { SpotsService } from './spots.service.ts';

@Module({
  providers: [SpotsService],
  controllers: [SpotsController],
})
export class SpotsModule {}
