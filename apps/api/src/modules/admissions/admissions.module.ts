import { Module } from '@nestjs/common';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { SaasModule } from '../saas/saas.module.js';
import { AdmissionsController } from './admissions.controller.js';
import { AdmissionsService } from './admissions.service.js';

@Module({
  imports: [SaasModule],
  controllers: [AdmissionsController],
  providers: [AdmissionsService, AuditAndOutboxService],
  exports: [AdmissionsService],
})
export class AdmissionsModule {}
