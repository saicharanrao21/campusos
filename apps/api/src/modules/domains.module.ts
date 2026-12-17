import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller.js';
import { AuditAndOutboxService } from '../common/audit.service.js';

export const BOUNDED_CONTEXTS = [
  'identity',
  'tenancy',
  'saas',
  'school_setup',
  'admissions',
  'students',
  'academics',
  'exams',
  'finance',
  'hr',
  'transport',
  'operations',
  'communication',
  'lms',
  'analytics',
  'compliance',
  'integrations',
] as const;

@Module({
  controllers: [HealthController],
  providers: [AuditAndOutboxService],
  exports: [AuditAndOutboxService],
})
export class DomainsModule {}
