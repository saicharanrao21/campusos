import { Module } from '@nestjs/common';
import { AuditAndOutboxService } from '../common/audit.service.js';
import { AuditController } from './compliance/audit.controller.js';
import { HealthController } from './health/health.controller.js';
import { AcademicsModule } from './academics/academics.module.js';
import { AdmissionsModule } from './admissions/admissions.module.js';
import { AnalyticsModule } from './analytics/analytics.module.js';
import { CommunicationModule } from './communication/communication.module.js';
import { ComplianceModule } from './compliance/compliance.module.js';
import { ExamsModule } from './exams/exams.module.js';
import { ExtensionsModule } from './extensions/extensions.module.js';
import { FinanceModule } from './finance/finance.module.js';
import { HrModule } from './hr/hr.module.js';
import { IdentityModule } from './identity/identity.module.js';
import { IntegrationsModule } from './integrations/integrations.module.js';
import { LmsModule } from './lms/lms.module.js';
import { MigrationModule } from './migration/migration.module.js';
import { OperationsModule } from './operations/operations.module.js';
import { SupportAccessController } from './platform/support-access.controller.js';
import { SupportAccessService } from './platform/support-access.service.js';
import { SaasModule } from './saas/saas.module.js';
import { SchoolSetupModule } from './school-setup/school-setup.module.js';
import { StudentsModule } from './students/students.module.js';
import { TransportModule } from './transport/transport.module.js';
import { TenancyController } from './tenancy/tenancy.controller.js';
import { TenancyService } from './tenancy/tenancy.service.js';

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
  imports: [
    IdentityModule,
    SaasModule,
    SchoolSetupModule,
    AdmissionsModule,
    StudentsModule,
    MigrationModule,
    AcademicsModule,
    ExamsModule,
    ExtensionsModule,
    AnalyticsModule,
    IntegrationsModule,
    LmsModule,
    CommunicationModule,
    ComplianceModule,
    FinanceModule,
    HrModule,
    OperationsModule,
    TransportModule,
  ],
  controllers: [
    HealthController,
    TenancyController,
    AuditController,
    SupportAccessController,
  ],
  providers: [AuditAndOutboxService, TenancyService, SupportAccessService],
  exports: [AuditAndOutboxService, IdentityModule],
})
export class DomainsModule {}
