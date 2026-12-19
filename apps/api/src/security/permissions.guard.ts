import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Permission, RoleId, TenantScope } from '@campusos/contracts';

export const PUBLIC_ROUTE_KEY = 'campusos:public_route';
export const AUTHENTICATED_SELF_KEY = 'campusos:authenticated_self';
export const REQUIRED_PERMISSIONS_KEY = 'campusos:required_permissions';
export const REQUIRED_ANY_PERMISSIONS_KEY = 'campusos:required_any_permissions';

export const AllowPublic = () => SetMetadata(PUBLIC_ROUTE_KEY, true);
export const AuthenticatedSelf = () => SetMetadata(AUTHENTICATED_SELF_KEY, true);
export const RequirePermissions = (...permissions: Permission[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);
export const RequireAnyPermissions = (...permissions: Permission[]) =>
  SetMetadata(REQUIRED_ANY_PERMISSIONS_KEY, permissions);

export interface AuthenticatedActor {
  userId: string;
  roleId: RoleId;
  permissions: readonly Permission[];
  scope: TenantScope;
  isPlatformAdmin: boolean;
  sessionId: string;
}

export interface RequestWithActor {
  actor?: AuthenticatedActor;
  correlationId?: string;
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const req = context.switchToHttp().getRequest<RequestWithActor>();
    const actor = req.actor;
    if (!actor) {
      throw new UnauthorizedException('Authentication required');
    }

    const isAuthenticatedSelf = this.reflector.getAllAndOverride<boolean>(
      AUTHENTICATED_SELF_KEY,
      [context.getHandler(), context.getClass()],
    );
    const required =
      this.reflector.getAllAndOverride<Permission[]>(REQUIRED_PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    const requiredAny =
      this.reflector.getAllAndOverride<Permission[]>(REQUIRED_ANY_PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    // Fail closed: every non-public route must declare explicit authorization policy.
    if (!isAuthenticatedSelf && required.length === 0 && requiredAny.length === 0) {
      throw new ForbiddenException('Endpoint missing explicit authorization policy');
    }

    if (isAuthenticatedSelf && required.length === 0 && requiredAny.length === 0) {
      return true;
    }

    const hasAll = required.every((perm) => actor.permissions.includes(perm));
    const hasAny =
      requiredAny.length === 0 || requiredAny.some((perm) => actor.permissions.includes(perm));

    if (!hasAll || !hasAny) {
      throw new ForbiddenException('Insufficient permissions for this resource or scope');
    }

    return true;
  }
}
