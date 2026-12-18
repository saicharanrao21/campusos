import { Module } from '@nestjs/common';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { CommunicationController } from './communication.controller.js';
import { CommunicationService } from './communication.service.js';

@Module({
  controllers: [CommunicationController],
  providers: [CommunicationService, AuditAndOutboxService],
  exports: [CommunicationService],
})
export class CommunicationModule {}
