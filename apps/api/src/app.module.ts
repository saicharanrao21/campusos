import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Module,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { CORRELATION_ID_HEADER, type ApiErrorResponse } from '@campusos/contracts';
import { DatabaseModule } from './database/db.module.js';
import { InfrastructureModule } from './infrastructure/infrastructure.module.js';
import { DomainsModule } from './modules/domains.module.js';
import { AuthSessionGuard } from './modules/identity/auth.guard.js';
import { PermissionsGuard } from './security/permissions.guard.js';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<{
      status: (code: number) => { send: (body: ApiErrorResponse) => void };
    }>();
    const req = ctx.getRequest<{
      headers: Record<string, string | undefined>;
      correlationId?: string;
    }>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const message =
      exception instanceof HttpException
        ? exception.message
        : 'Unexpected internal server error';

    const code =
      exception instanceof HttpException
        ? exception.constructor.name.replace(/Exception$/, '').toUpperCase()
        : 'INTERNAL_SERVER_ERROR';

    const body: ApiErrorResponse = {
      statusCode: status,
      code,
      message,
      correlationId: req.correlationId ?? req.headers[CORRELATION_ID_HEADER] ?? 'unknown',
      timestamp: new Date().toISOString(),
    };

    reply.status(status).send(body);
  }
}

@Module({
  imports: [DatabaseModule, InfrastructureModule, DomainsModule],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AuthSessionGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule {}
