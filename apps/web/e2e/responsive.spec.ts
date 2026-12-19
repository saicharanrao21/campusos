import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-390', width: 390, height: 844 },
] as const;

const ROUTES = ['/', '/erp', '/workspaces', '/super-admin', '/extensions', '/help', '/login', '/portal', '/site'] as const;

for (const vp of VIEWPORTS) {
  test(`Responsive & WCAG 2.2 AA check at ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const route of ROUTES) {
      await page.goto(route);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `Horizontal overflow on ${route} at ${vp.name}`).toBeLessThanOrEqual(2);

      const axe = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(axe.violations, `WCAG 2.2 AA failure on ${route} at ${vp.name}`).toEqual([]);
    }
  });
}
