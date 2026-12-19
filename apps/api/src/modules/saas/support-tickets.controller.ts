import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { CreateTicketSchema, UpdateTicketSchema } from '@campusos/contracts';
import {
  AuthenticatedSelf,
  RequireAnyPermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { SupportTicketsService } from './support-tickets.service.js';

@Controller('support/tickets')
export class SupportTicketsController {
  constructor(private readonly ticketsService: SupportTicketsService) {}

  @AuthenticatedSelf()
  @Post()
  createTicket(@Body() body: unknown, @Req() req: RequestWithActor) {
    const parsed = CreateTicketSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join('; '));
    }
    return this.ticketsService.createTicket(
      req.actor!,
      parsed.data,
      req.correlationId ?? 'corr-tkt',
    );
  }

  @AuthenticatedSelf()
  @Get()
  listTickets(@Req() req: RequestWithActor) {
    return this.ticketsService.listTickets(req.actor!);
  }

  @RequireAnyPermissions('support:tickets:manage', 'org:manage', 'platform:tenants:manage')
  @Patch(':id')
  updateTicket(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    const parsed = UpdateTicketSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join('; '));
    }
    return this.ticketsService.updateTicket(
      req.actor!,
      id,
      parsed.data,
      req.correlationId ?? 'corr-tkt-upd',
    );
  }
}
