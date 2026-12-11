import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Spot } from './spot.entity.ts';
import { SpotsController } from './spots.controller.ts';
import { SpotsService } from './spots.service.ts';

@Module({
  imports: [TypeOrmModule.forFeature([Spot])],
  providers: [SpotsService],
  controllers: [SpotsController],
})
export class SpotsModule {}
