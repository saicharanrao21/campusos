import { Module } from '@nestjs/common';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { AcademicsController } from './academics.controller.js';
import { AcademicsService } from './academics.service.js';

@Module({
  controllers: [AcademicsController],
  providers: [AcademicsService, AuditAndOutboxService],
  exports: [AcademicsService],
})
export class AcademicsModule {}
