import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

export interface RequestContextState {
  correlationId: string;
  organizationId?: string;
  schoolId?: string | null;
  campusId?: string | null;
  userId?: string;
  roleId?: string;
  isPlatformAdmin?: boolean;
}

const storage = new AsyncLocalStorage<RequestContextState>();

export function runWithRequestContext<T>(state: RequestContextState, fn: () => T): T {
  return storage.run(state, fn);
}

export function getRequestContext(): RequestContextState | undefined {
  return storage.getStore();
}

export function resolveCorrelationId(headerValue?: string | string[]): string {
  const raw = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (raw && /^[a-zA-Z0-9._-]{8,128}$/.test(raw)) {
    return raw;
  }
  return randomUUID();
}
