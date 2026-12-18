import { Module } from '@nestjs/common';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { LmsController } from './lms.controller.js';
import { LmsService } from './lms.service.js';

@Module({
  controllers: [LmsController],
  providers: [LmsService, AuditAndOutboxService],
  exports: [LmsService],
})
export class LmsModule {}
