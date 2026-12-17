import { Module } from '@nestjs/common';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { AuthController } from './auth.controller.js';
import { AuthSessionGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';

@Module({
  controllers: [AuthController],
  providers: [AuthService, AuthSessionGuard, AuditAndOutboxService],
  exports: [AuthService, AuthSessionGuard],
})
export class IdentityModule {}
