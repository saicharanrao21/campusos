import { Module } from '@nestjs/common';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { TransportController } from './transport.controller.js';
import { TransportService } from './transport.service.js';

@Module({
  controllers: [TransportController],
  providers: [TransportService, AuditAndOutboxService],
  exports: [TransportService],
})
export class TransportModule {}
