import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /transport', async ({ page }) => {
  await page.goto('/transport');
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
});

test('End-to-end Transport flow: Register Bus -> Route & Stops -> Assign Student -> Start Trip -> GPS Ping -> Board -> SOS Alert -> Fuel Log', async ({
  page,
}) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  await page.goto('/login');
  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Nila Transport ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(`nila-${uid}`);
  await page.getByLabel('School Name').fill('Nila Public School');
  await page.getByLabel('Main Campus Name').fill('Main Campus');
  await page.getByLabel('Full Name').fill('Mohan Fleet');
  await page.getByLabel('Owner Email').fill(`mohan-${uid}@nila.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('NilaStrong#2026');
  await page.getByRole('button', { name: 'Create Organization & Sign In' }).click();
  await expect(page).toHaveURL(/\/security/);

  await page.goto('/setup');
  await page.getByRole('button', { name: 'Save Academic Year' }).click();
  await expect(page.getByText('2026-27', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Grades & Sections' }).click();
  await page.getByRole('button', { name: 'Create Grade' }).click();
  await expect(page.getByText('Created Grade Grade 6')).toBeVisible();
  await page.getByRole('button', { name: 'Create Section' }).click();
  await expect(page.getByText('Section A · Capacity 40')).toBeVisible();

  await page.goto('/admissions');
  await page.getByRole('button', { name: 'Applications & Docs' }).click();
  await page.getByRole('button', { name: 'Submit Direct Application' }).click();
  await page.getByRole('button', { name: 'Offers, Payments & Convert' }).click();
  await page.getByRole('button', { name: 'Convert to Enrolled Student' }).click();
  await expect(page.getByText(/ADM-\d{4}-0001/)).toBeVisible();

  await page.goto('/transport');
  await expect(page.getByRole('heading', { name: 'Transport, Fleet Safety & Boarding Control' })).toBeVisible();

  await page.getByRole('button', { name: 'Register Permitted Bus' }).click();
  await expect(page.getByRole('button', { name: 'Create Route & Stops' })).toBeEnabled();
  await page.getByRole('button', { name: 'Create Route & Stops' }).click();
  await expect(page.getByText('North Express Loop').first()).toBeVisible();

  await page.getByRole('button', { name: 'Assign First Student to Route' }).click();
  await expect(page.getByText('Assigned Student to Route Stop')).toBeVisible();

  await page.getByRole('button', { name: 'Trips, GPS & Boarding' }).click();
  await page.getByRole('button', { name: 'Pass Checklist & Start Trip' }).click();
  await expect(page.getByText('in_progress').first()).toBeVisible();

  await page.getByRole('button', { name: 'Send GPS Ping' }).click();
  await expect(page.getByText(/min/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Board Assigned Student' }).click();
  await expect(page.getByText('Verified Student Boarding').first()).toBeVisible();

  await page.getByRole('button', { name: 'SOS & Incidents' }).click();
  await page.getByRole('button', { name: 'Trigger Delay / SOS Alert' }).click();
  await expect(page.getByText(/Heavy rain junction delay/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Fuel & Maintenance' }).click();
  await page.getByRole('button', { name: 'Log Fuel Refill (₹3,800)' }).click();
  await expect(page.getByText('Bharat Petroleum Station').first()).toBeVisible();
});
