'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { useCallback, useEffect, useState } from 'react';
import { ROLE_NAMES } from '@campusos/contracts';
import { CampusOsSessionContext, type CampusOsSessionUser } from '@campusos/ui';
import { apiFetch, clearStoredTokens, getStoredTokens } from '../lib/api-client';

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
          },
        },
      }),
  );
  const [session, setSession] = useState<CampusOsSessionUser | null>(null);

  const signOut = useCallback(async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST', skipRefresh: true });
    } catch {
      // Clear local session regardless of network state.
    }
    clearStoredTokens();
    setSession(null);
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }, []);

  const hydrateSession = useCallback(async () => {
    if (!getStoredTokens().accessToken) {
      setSession(null);
      return;
    }
    try {
      const me = await apiFetch<{
        userId: string;
        roleId: string;
        permissions: string[];
      }>('/auth/me');
      const roleName =
        (ROLE_NAMES as Record<string, string>)[me.roleId] ?? me.roleId;
      const isPlatformRole =
        me.roleId === 'ROLE-001' ||
        me.roleId === 'ROLE-020' ||
        me.permissions.some((p) =>
          p === 'platform:tenants:manage' ||
          p === 'platform:plans:manage' ||
          p === 'platform:flags:manage' ||
          p === 'platform:incidents:manage' ||
          p === 'platform:audit:read' ||
          p === 'support:tickets:manage',
        );
      setSession({
        userId: me.userId,
        roleId: me.roleId,
        roleName,
        permissions: me.permissions,
        isPlatformRole,
        onSignOut: () => {
          void signOut();
        },
      });
    } catch {
      setSession(null);
    }
  }, [signOut]);

  useEffect(() => {
    void hydrateSession();
    const handler = () => {
      void hydrateSession();
    };
    window.addEventListener('campusos:auth-changed', handler);
    return () => window.removeEventListener('campusos:auth-changed', handler);
  }, [hydrateSession]);

  return (
    <QueryClientProvider client={queryClient}>
      <CampusOsSessionContext.Provider value={session}>
        {children}
      </CampusOsSessionContext.Provider>
    </QueryClientProvider>
  );
}
