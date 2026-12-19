import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import {
  LoginSchema,
  MfaVerifySchema,
  RefreshTokenSchema,
  RegisterOrgSchema,
  SwitchScopeSchema,
} from '@campusos/contracts';
import {
  AllowPublic,
  AuthenticatedSelf,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { AuthService } from './auth.service.js';

interface AuthHttpRequest extends RequestWithActor {
  headers: Record<string, string | string[] | undefined>;
  ip?: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @AllowPublic()
  @Post('register-org')
  registerOrg(@Body() body: unknown, @Req() req: AuthHttpRequest) {
    const parsed = RegisterOrgSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join('; '));
    }
    return this.authService.registerOrganization(parsed.data, req.correlationId ?? 'corr-reg');
  }

  @AllowPublic()
  @Post('login')
  login(@Body() body: unknown, @Req() req: AuthHttpRequest) {
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join('; '));
    }
    const ua = String(req.headers['user-agent'] ?? 'unknown');
    const fp = `${parsed.data.platform}:${ua.slice(0, 64)}`;
    return this.authService.login(parsed.data, fp, req.correlationId ?? 'corr-login');
  }

  @AllowPublic()
  @Post('refresh')
  refresh(@Body() body: unknown, @Req() req: AuthHttpRequest) {
    const parsed = RefreshTokenSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join('; '));
    }
    return this.authService.refreshSession(
      parsed.data.refreshToken,
      req.correlationId ?? 'corr-refresh',
    );
  }

  @AuthenticatedSelf()
  @Post('mfa/setup')
  setupMfa(@Req() req: AuthHttpRequest) {
    return this.authService.setupMfa(req.actor!, req.correlationId ?? 'corr-mfa-setup');
  }

  @AuthenticatedSelf()
  @Post('mfa/verify')
  verifyMfa(@Body() body: unknown, @Req() req: AuthHttpRequest) {
    const parsed = MfaVerifySchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join('; '));
    }
    return this.authService.verifyAndEnableMfa(
      req.actor!,
      parsed.data.code,
      req.correlationId ?? 'corr-mfa-verify',
    );
  }

  @AuthenticatedSelf()
  @Post('switch-scope')
  switchScope(@Body() body: unknown, @Req() req: AuthHttpRequest) {
    const parsed = SwitchScopeSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join('; '));
    }
    return this.authService.switchScope(
      req.actor!,
      parsed.data.membershipId,
      req.correlationId ?? 'corr-switch',
    );
  }

  @AuthenticatedSelf()
  @Get('sessions')
  listSessions(@Req() req: AuthHttpRequest) {
    return this.authService.listSessions(req.actor!);
  }

  @AuthenticatedSelf()
  @Delete('sessions/:sessionId')
  revokeSession(@Param('sessionId') sessionId: string, @Req() req: AuthHttpRequest) {
    return this.authService.revokeSession(
      req.actor!,
      sessionId,
      req.correlationId ?? 'corr-revoke',
    );
  }

  @AuthenticatedSelf()
  @Post('logout')
  logout(@Req() req: AuthHttpRequest) {
    return this.authService.revokeSession(
      req.actor!,
      req.actor!.sessionId,
      req.correlationId ?? 'corr-logout',
    );
  }

  @AuthenticatedSelf()
  @Get('me')
  me(@Req() req: AuthHttpRequest) {
    return {
      userId: req.actor!.userId,
      roleId: req.actor!.roleId,
      permissions: req.actor!.permissions,
      scope: req.actor!.scope,
      sessionId: req.actor!.sessionId,
    };
  }
}
