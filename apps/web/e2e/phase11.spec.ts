import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /hr', async ({ page }) => {
  await page.goto('/hr');
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
});

test('End-to-end HR & Payroll flow: Director Blocked From Salaries -> Invite HR Manager -> Onboard Teacher -> Run Locked Payroll -> Attendance Edit Blocked 409', async ({
  page,
  request,
}) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  // 1. Provision org as ROLE-002 (Director) and verify Salaries tab is RESTRICTED to HR/Accountant (TST-017)
  await page.goto('/login');
  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Bhadra HR ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(`bhadra-${uid}`);
  await page.getByLabel('School Name').fill('Bhadra Public School');
  await page.getByLabel('Main Campus Name').fill('Main Campus');
  await page.getByLabel('Full Name').fill('Raghav Director');
  await page.getByLabel('Owner Email').fill(`raghav-${uid}@bhadra.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('BhadraStrong#2026');
  await page.getByRole('button', { name: 'Create Organization & Sign In' }).click();
  await expect(page).toHaveURL(/\/erp/);

  await page.goto('/hr');
  await expect(page.getByRole('heading', { name: 'HR, Staff Attendance & Statutory Payroll' })).toBeVisible();
  await page.getByRole('button', { name: 'Salaries & Payroll Run' }).click();
  await expect(page.getByText('Salary Visibility Restricted (TST-017)')).toBeVisible();

  await page.getByRole('button', { name: 'Staff & Onboarding' }).click();
  await page.getByRole('button', { name: 'Onboard Mathematics Teacher' }).click();
  await expect(page.getByText('Meenakshi Iyer')).toBeVisible();
  await page.getByRole('button', { name: 'Verify Police & POCSO Compliance' }).click();
  await expect(page.getByText('active').first()).toBeVisible();

  // 2. Provision HR Manager (ROLE-011) via API using owner token from sessionStorage, then sign in as HR Manager on /login
  const tokens = await page.evaluate(() => ({
    accessToken: window.sessionStorage.getItem('campusos_access_token'),
  }));
  const secRes = await request.get('http://127.0.0.1:4000/api/v1/hr/overview', {
    headers: { authorization: `Bearer ${tokens.accessToken}` },
  });
  expect(secRes.status()).toBe(200);
  const hrOverview = (await secRes.json()) as {
    schools: { id: string }[];
    campuses: { id: string }[];
  };

  const hrEmail = `hrmanager-${uid}@bhadra.test`;
  const invRes = await request.post('http://127.0.0.1:4000/api/v1/tenancy/invitations', {
    headers: { authorization: `Bearer ${tokens.accessToken}` },
    data: {
      email: hrEmail,
      roleId: 'ROLE-011',
      schoolId: hrOverview.schools[0]!.id,
      campusId: hrOverview.campuses[0]!.id,
    },
  });
  expect(invRes.status()).toBe(201);
  const invJson = (await invRes.json()) as { inviteToken: string };

  await request.post('http://127.0.0.1:4000/api/v1/tenancy/invitations/accept', {
    data: { token: invJson.inviteToken, displayName: 'Aruna HR Manager', password: 'HrStrongPassword#2026' },
  });

  // Sign in as HR Manager via /login — lands directly on /hr home route
  await page.goto('/login');
  await page.getByLabel('Work Email').fill(hrEmail);
  await page.getByLabel('Password').fill('HrStrongPassword#2026');
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/hr/);

  // 3. Verify role badge + Sign Out + permission-filtered School ERP sidebar, then run payroll flow
  await expect(page.getByRole('link', { name: 'HR Manager' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign Out' }).first()).toBeVisible();
  await expect(page.locator('aside a[href="/transport"]')).toHaveCount(0);
  await expect(page.locator('aside a[href="/super-admin"]')).toHaveCount(0);
  await expect(page.locator('aside a[href="/finance"]')).toHaveCount(0);
  await expect(page.locator('aside a[href="/hr"]')).toBeVisible();
  await page.getByRole('button', { name: 'Attendance & Leaves' }).click();
  await page.getByRole('button', { name: 'Record Staff Present (2026-08-10)' }).click();
  await expect(page.getByText('Logged Biometric Present Day').first()).toBeVisible();

  await page.getByRole('button', { name: 'Salaries & Payroll Run' }).click();
  await page.getByRole('button', { name: 'Save Salary Structure (₹65,000)' }).click();
  await expect(page.getByRole('button', { name: 'Run & Lock Payroll (2026-08)' })).toBeEnabled();
  await page.getByRole('button', { name: 'Run & Lock Payroll (2026-08)' }).click();
  await expect(page.getByText('Finalized & Posted to Ledger').first()).toBeVisible();

  await page.getByRole('button', { name: 'Attendance & Leaves' }).click();
  await page.getByRole('button', { name: 'Correct Attendance (2026-08-11)' }).click();
  await expect(page.getByText(/finalized and locked; staff attendance/i).first()).toBeVisible();

  await page.getByRole('button', { name: 'CPD & Exit Settlement' }).click();
  await page.getByRole('button', { name: 'Process Full & Final Exit' }).click();
  await expect(page.getByText('Processed Final Exit & Revoked Staff Access').first()).toBeVisible();

  // 4. Sign Out clears session and returns to /login
  await page.getByRole('button', { name: 'Sign Out' }).first().click();
  await expect(page).toHaveURL(/\/login/);
  const remaining = await page.evaluate(() => window.sessionStorage.getItem('campusos_access_token'));
  expect(remaining).toBeNull();
});
