import { Module } from '@nestjs/common';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { SaasController } from './saas.controller.js';
import { SaasService } from './saas.service.js';
import { SupportTicketsController } from './support-tickets.controller.js';
import { SupportTicketsService } from './support-tickets.service.js';

@Module({
  controllers: [SaasController, SupportTicketsController],
  providers: [SaasService, SupportTicketsService, AuditAndOutboxService],
  exports: [SaasService, SupportTicketsService],
})
export class SaasModule {}
