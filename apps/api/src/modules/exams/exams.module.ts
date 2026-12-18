import { Module } from '@nestjs/common';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { ExamsController } from './exams.controller.js';
import { ExamsService } from './exams.service.js';

@Module({
  controllers: [ExamsController],
  providers: [ExamsService, AuditAndOutboxService],
  exports: [ExamsService],
})
export class ExamsModule {}
