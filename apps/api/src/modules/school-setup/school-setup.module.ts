import { Module } from '@nestjs/common';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { SchoolSetupController } from './school-setup.controller.js';
import { SchoolSetupService } from './school-setup.service.js';

@Module({
  controllers: [SchoolSetupController],
  providers: [SchoolSetupService, AuditAndOutboxService],
  exports: [SchoolSetupService],
})
export class SchoolSetupModule {}
