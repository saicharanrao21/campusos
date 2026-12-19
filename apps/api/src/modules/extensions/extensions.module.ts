import { Module } from '@nestjs/common';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { ExtensionsController } from './extensions.controller.js';
import { ExtensionsService } from './extensions.service.js';

@Module({
  controllers: [ExtensionsController],
  providers: [ExtensionsService, AuditAndOutboxService],
})
export class ExtensionsModule {}
