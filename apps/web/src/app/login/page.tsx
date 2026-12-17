'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Button,
  ErrorRecoveryPanel,
  FormSection,
  StatusBadge,
} from '@campusos/ui';
import { apiFetch, setStoredTokens } from '../../lib/api-client';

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
        router.push('/security');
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
      router.push('/security');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Organization onboarding failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ maxWidth: 680, margin: '0 auto', padding: '36px 20px', display: 'grid', gap: 18 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <StatusBadge label="Phase 1 · Live PostgreSQL Auth & RLS" tone="success" />
          <h1 style={{ margin: '10px 0 4px' }}>CampusOS Authentication & Onboarding</h1>
          <p style={{ margin: 0, color: 'var(--cos-muted)' }}>
            Sign in with password + optional TOTP MFA, or provision a new school organization.
          </p>
        </div>
        <Link href="/" className="cos-btn cos-btn-secondary">
          Home
        </Link>
      </header>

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
  );
}
