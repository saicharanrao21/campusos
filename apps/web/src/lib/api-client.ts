'use client';

const API_BASE =
  process.env['NEXT_PUBLIC_API_BASE_URL'] ?? 'http://127.0.0.1:4000/api/v1';

const ACCESS_KEY = 'campusos_access_token';
const REFRESH_KEY = 'campusos_refresh_token';

export function getStoredTokens(): { accessToken: string | null; refreshToken: string | null } {
  if (typeof window === 'undefined') return { accessToken: null, refreshToken: null };
  return {
    accessToken: window.sessionStorage.getItem(ACCESS_KEY),
    refreshToken: window.sessionStorage.getItem(REFRESH_KEY),
  };
}

export function setStoredTokens(accessToken: string, refreshToken?: string | null): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(ACCESS_KEY, accessToken);
  if (refreshToken) {
    window.sessionStorage.setItem(REFRESH_KEY, refreshToken);
  }
}

export function clearStoredTokens(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(ACCESS_KEY);
  window.sessionStorage.removeItem(REFRESH_KEY);
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const { token, headers, ...rest } = init;
  const auth = token === null ? null : (token ?? getStoredTokens().accessToken);
  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: {
      ...(rest.body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(auth ? { authorization: `Bearer ${auth}` } : {}),
      ...(headers ?? {}),
    },
  });

  const text = await res.text();
  const body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (!res.ok) {
    const msg =
      typeof body['message'] === 'string'
        ? body['message']
        : `Request failed with HTTP ${res.status}`;
    throw new Error(msg);
  }
  return body as T;
}
