import { Controller, Get, Query, Req } from '@nestjs/common';
import { desc } from 'drizzle-orm';
import { DatabaseService } from '../../database/db.module.js';
import { auditEvents } from '../../database/schema/index.js';
import { RequirePermissions, type RequestWithActor } from '../../security/permissions.guard.js';

@Controller('audit')
export class AuditController {
  constructor(private readonly dbService: DatabaseService) {}

  @RequirePermissions('audit:read')
  @Get('events')
  async listAuditEvents(@Query('limit') limitParam: string | undefined, @Req() req: RequestWithActor) {
    const limit = Math.min(100, Math.max(1, Number(limitParam ?? 50) || 50));
    const actor = req.actor!;
    const rows = await this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) =>
        tx
          .select()
          .from(auditEvents)
          .orderBy(desc(auditEvents.occurredAt))
          .limit(limit),
    );
    return { events: rows };
  }
}
