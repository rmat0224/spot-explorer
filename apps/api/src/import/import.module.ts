import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ImportRun } from './import-run.entity.ts';
import { ImportService } from './import.service.ts';
import { ImportsController } from './imports.controller.ts';

@Module({
  imports: [TypeOrmModule.forFeature([ImportRun])],
  providers: [ImportService],
  controllers: [ImportsController],
  exports: [ImportService],
})
export class ImportModule {}
