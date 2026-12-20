'use client';

const API_BASE =
  process.env['NEXT_PUBLIC_API_BASE_URL'] ?? 'http://127.0.0.1:4000/api/v1';

const ACCESS_KEY = 'campusos_access_token';
const REFRESH_KEY = 'campusos_refresh_token';

let activeRefreshPromise: Promise<string | null> | null = null;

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
  window.dispatchEvent(new Event('campusos:auth-changed'));
}

export function clearStoredTokens(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(ACCESS_KEY);
  window.sessionStorage.removeItem(REFRESH_KEY);
  window.dispatchEvent(new Event('campusos:auth-changed'));
}

async function refreshAccessTokenOnce(): Promise<string | null> {
  const { refreshToken } = getStoredTokens();
  if (!refreshToken) return null;
  if (activeRefreshPromise) return activeRefreshPromise;

  activeRefreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        clearStoredTokens();
        return null;
      }
      const data = (await res.json()) as { accessToken?: string; refreshToken?: string };
      if (!data.accessToken) {
        clearStoredTokens();
        return null;
      }
      setStoredTokens(data.accessToken, data.refreshToken ?? refreshToken);
      return data.accessToken;
    } catch {
      return null;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit & { token?: string | null; skipRefresh?: boolean } = {},
): Promise<T> {
  const { token, headers, skipRefresh, ...rest } = init;
  const auth = token === null ? null : (token ?? getStoredTokens().accessToken);

  const doFetch = (bearer: string | null) =>
    fetch(`${API_BASE}${path}`, {
      ...rest,
      headers: {
        ...(rest.body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
        ...(headers ?? {}),
      },
    });

  let res = await doFetch(auth);
  if (
    res.status === 401 &&
    !skipRefresh &&
    token === undefined &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/refresh') &&
    !path.startsWith('/auth/register-org')
  ) {
    const renewed = await refreshAccessTokenOnce();
    if (renewed) {
      res = await doFetch(renewed);
    }
  }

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
