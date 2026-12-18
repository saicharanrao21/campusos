import { Module } from '@nestjs/common';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { ComplianceController } from './compliance.controller.js';
import { ComplianceService } from './compliance.service.js';

@Module({
  controllers: [ComplianceController],
  providers: [ComplianceService, AuditAndOutboxService],
})
export class ComplianceModule {}
