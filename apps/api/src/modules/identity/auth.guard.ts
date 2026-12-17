import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PUBLIC_ROUTE_KEY, type RequestWithActor } from '../../security/permissions.guard.js';
import { AuthService } from './auth.service.js';

interface HttpRequestLike extends RequestWithActor {
  headers: Record<string, string | string[] | undefined>;
}

function singleHeader(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

@Injectable()
export class AuthSessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const req = context.switchToHttp().getRequest<HttpRequestLike>();
    const authHeader = singleHeader(req.headers['authorization']);
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Bearer token required');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const actor = await this.authService.resolveActorFromBearerToken({
      token,
      claimedOrgId: singleHeader(req.headers['x-organization-id']),
      claimedSchoolId: singleHeader(req.headers['x-school-id']),
      claimedCampusId: singleHeader(req.headers['x-campus-id']),
    });

    req.actor = actor;
    return true;
  }
}
