import { describe, expect, it } from 'vitest';
import {
  CAMPUSOS_TOKENS,
  ROLE_PERMISSION_MAP,
  RoleIdSchema,
  createDomainEvent,
  formatInrFromPaise,
  rupeesToPaise,
} from '../src/index.js';

describe('@campusos/contracts', () => {
  it('defines all 34 system roles from ROLE-001 to ROLE-034 and matches SchoolOne hero tokens', () => {
    expect(RoleIdSchema.options).toHaveLength(34);
    for (const roleId of RoleIdSchema.options) {
      expect(ROLE_PERMISSION_MAP[roleId]).toBeDefined();
    }
    expect(CAMPUSOS_TOKENS.colors.heroStart).toBe('#5B4BF5');
    expect(CAMPUSOS_TOKENS.colors.heroEnd).toBe('#3B6CF6');
  });

  it('handles integer minor units (paise) safely', () => {
    expect(rupeesToPaise(12500.5)).toBe(1250050);
    expect(formatInrFromPaise(1250000)).toContain('12,500');
  });

  it('validates domain.entity.action.v1 event naming', () => {
    const evt = createDomainEvent({
      eventId: '11111111-1111-4111-8111-111111111111',
      eventType: 'finance.payment.succeeded.v1',
      tenantScope: {
        organizationId: '22222222-2222-4222-8222-222222222222',
        schoolId: '33333333-3333-4333-8333-333333333333',
        campusId: null,
      },
      actor: { actor_type: 'system', actor_id: 'webhook-worker' },
      correlationId: 'corr-123',
      payload: { amountMinor: 1250000 },
    });
    expect(evt.schema_version).toBe(1);
    expect(() =>
      createDomainEvent({
        eventId: '11111111-1111-4111-8111-111111111111',
        eventType: 'invalid_event',
        tenantScope: { organizationId: '22222222-2222-4222-8222-222222222222' },
        actor: { actor_type: 'system', actor_id: 'test' },
        correlationId: 'corr-123',
        payload: {},
      }),
    ).toThrow();
  });
});
