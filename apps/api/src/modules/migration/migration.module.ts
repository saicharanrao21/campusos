import { Module } from '@nestjs/common';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { SaasModule } from '../saas/saas.module.js';
import { MigrationController } from './migration.controller.js';
import { MigrationService } from './migration.service.js';

@Module({
  imports: [SaasModule],
  controllers: [MigrationController],
  providers: [MigrationService, AuditAndOutboxService],
  exports: [MigrationService],
})
export class MigrationModule {}
