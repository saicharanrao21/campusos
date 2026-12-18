import { Module } from '@nestjs/common';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { HrController } from './hr.controller.js';
import { HrService } from './hr.service.js';

@Module({
  controllers: [HrController],
  providers: [HrService, AuditAndOutboxService],
  exports: [HrService],
})
export class HrModule {}
