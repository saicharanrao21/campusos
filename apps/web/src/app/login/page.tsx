'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import {
  Button,
  ErrorRecoveryPanel,
  FormSection,
  StatusBadge,
} from '@campusos/ui';
import { resolveRoleHomeRoute } from '@campusos/contracts';
import { apiFetch, setStoredTokens } from '../../lib/api-client';

function resolveSafeNextRoute(roleId: string | undefined): string {
  if (typeof window !== 'undefined') {
    const next = new URLSearchParams(window.location.search).get('next');
    if (next && next.startsWith('/') && !next.startsWith('//')) {
      return next;
    }
  }
  return resolveRoleHomeRoute(roleId);
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [mfaPrompted, setMfaPrompted] = useState(false);

  // Register Org fields
  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [schoolCode, setSchoolCode] = useState('GVS');
  const [schoolName, setSchoolName] = useState('');
  const [campusCode, setCampusCode] = useState('MAIN');
  const [campusName, setCampusName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{
        mfaRequired?: boolean;
        accessToken?: string;
        refreshToken?: string;
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          ...(totpCode ? { totpCode } : {}),
          platform: 'web',
        }),
      });
      if (res.mfaRequired) {
        setMfaPrompted(true);
      } else if (res.accessToken) {
        setStoredTokens(res.accessToken, res.refreshToken);
        let roleId: string | undefined;
        try {
          const me = await apiFetch<{ roleId: string }>('/auth/me', { token: res.accessToken });
          roleId = me.roleId;
        } catch {
          // Fall back to default role router
        }
        router.push(resolveSafeNextRoute(roleId));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterOrg(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{
        accessToken: string;
        refreshToken: string;
      }>('/auth/register-org', {
        method: 'POST',
        body: JSON.stringify({
          organizationName: orgName,
          organizationSlug: orgSlug,
          schoolCode,
          schoolName,
          campusCode,
          campusName,
          ownerName,
          ownerEmail,
          password: ownerPassword,
        }),
      });
      setStoredTokens(res.accessToken, res.refreshToken);
      router.push(resolveSafeNextRoute('ROLE-002'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Organization onboarding failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--cos-canvas)' }}>
      <header
        style={{
          background: 'var(--so-hero-gradient)',
          color: '#ffffff',
          boxShadow: '0 6px 20px rgba(79, 70, 229, 0.22)',
        }}
      >
        <div
          style={{
            maxWidth: 740,
            margin: '0 auto',
            padding: '14px 20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                background: '#ffffff',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <ShieldCheck size={20} color="#4f46e5" aria-hidden="true" />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 17 }}>CampusOS</div>
              <div style={{ fontSize: 12, color: '#eef0ff' }}>Unified SchoolOne UI · Multi-Tenant RLS</div>
            </div>
          </div>
          <nav aria-label="Authentication navigation" style={{ display: 'flex', gap: 8 }}>
            <Link
              href="/site"
              className="cos-btn cos-btn-ghost"
              style={{ color: '#ffffff', border: '1px solid rgba(255,255,255,0.34)' }}
            >
              Public Microsite
            </Link>
            <Link href="/" className="cos-btn cos-btn-secondary">
              Home
            </Link>
          </nav>
        </div>
      </header>

      <main style={{ maxWidth: 720, margin: '0 auto', padding: '28px 20px 44px', display: 'grid', gap: 18 }}>
        <section className="cos-hero-banner" aria-label="Authentication header">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <StatusBadge label="Phase 1 · Live PostgreSQL Auth & RLS" tone="success" />
          </div>
          <h1 style={{ margin: '0 0 6px', fontSize: 28, color: '#ffffff' }}>
            CampusOS Authentication & Onboarding
          </h1>
          <p style={{ margin: 0, color: '#e2e8f0', maxWidth: '58ch' }}>
            Sign in with password + optional TOTP MFA, or provision a new school organization.
          </p>
        </section>

      <div style={{ display: 'flex', gap: 10 }}>
        <Button
          type="button"
          variant={mode === 'login' ? 'primary' : 'secondary'}
          onClick={() => {
            setMode('login');
            setError(null);
          }}
        >
          Sign In
        </Button>
        <Button
          type="button"
          variant={mode === 'register' ? 'primary' : 'secondary'}
          onClick={() => {
            setMode('register');
            setError(null);
          }}
        >
          Provision Organization
        </Button>
      </div>

      {error ? <ErrorRecoveryPanel title="Authentication Error" message={error} /> : null}

      {mode === 'login' ? (
        <form onSubmit={handleLogin} className="cos-card" style={{ display: 'grid', gap: 14 }}>
          <FormSection title="Account Credentials">
            <label style={{ display: 'grid', gap: 6 }}>
              <span>Work Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="cos-input"
              />
            </label>
            <label style={{ display: 'grid', gap: 6 }}>
              <span>Password</span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="cos-input"
              />
            </label>
            {mfaPrompted ? (
              <label style={{ display: 'grid', gap: 6 }}>
                <span>6-Digit Authenticator Code (TOTP)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  className="cos-input"
                />
              </label>
            ) : null}
          </FormSection>
          <Button type="submit" variant="primary" disabled={loading}>
            {loading ? 'Signing in...' : mfaPrompted ? 'Verify MFA & Sign In' : 'Sign In'}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleRegisterOrg} className="cos-card" style={{ display: 'grid', gap: 14 }}>
          <FormSection title="Organization, School & First Campus">
            <label style={{ display: 'grid', gap: 6 }}>
              <span>Organization / Trust Name</span>
              <input
                required
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="cos-input"
              />
            </label>
            <label style={{ display: 'grid', gap: 6 }}>
              <span>Organization Slug (lowercase)</span>
              <input
                required
                value={orgSlug}
                onChange={(e) => setOrgSlug(e.target.value)}
                placeholder="green-valley-trust"
                className="cos-input"
              />
            </label>
            <label style={{ display: 'grid', gap: 6 }}>
              <span>School Name</span>
              <input
                required
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="cos-input"
              />
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label style={{ display: 'grid', gap: 6 }}>
                <span>School Code</span>
                <input
                  required
                  value={schoolCode}
                  onChange={(e) => setSchoolCode(e.target.value)}
                  className="cos-input"
                />
              </label>
              <label style={{ display: 'grid', gap: 6 }}>
                <span>Main Campus Code</span>
                <input
                  required
                  value={campusCode}
                  onChange={(e) => setCampusCode(e.target.value)}
                  className="cos-input"
                />
              </label>
            </div>
            <label style={{ display: 'grid', gap: 6 }}>
              <span>Main Campus Name</span>
              <input
                required
                value={campusName}
                onChange={(e) => setCampusName(e.target.value)}
                className="cos-input"
              />
            </label>
          </FormSection>

          <FormSection title="Organization Owner Account">
            <label style={{ display: 'grid', gap: 6 }}>
              <span>Full Name</span>
              <input
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="cos-input"
              />
            </label>
            <label style={{ display: 'grid', gap: 6 }}>
              <span>Owner Email</span>
              <input
                type="email"
                required
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                className="cos-input"
              />
            </label>
            <label style={{ display: 'grid', gap: 6 }}>
              <span>Password (minimum 10 characters)</span>
              <input
                type="password"
                minLength={10}
                required
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                className="cos-input"
              />
            </label>
          </FormSection>

          <Button type="submit" variant="primary" disabled={loading}>
            {loading ? 'Provisioning tenant...' : 'Create Organization & Sign In'}
          </Button>
        </form>
      )}
      </main>
    </div>
  );
}
