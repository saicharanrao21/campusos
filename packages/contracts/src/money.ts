import { z } from 'zod';

export const CurrencyCodeSchema = z.enum(['INR', 'USD', 'AED', 'GBP', 'SGD']);
export type CurrencyCode = z.infer<typeof CurrencyCodeSchema>;

export const MoneyPaiseSchema = z.object({
  amountMinor: z.number().int(),
  currency: CurrencyCodeSchema.default('INR'),
});

export type MoneyPaise = z.infer<typeof MoneyPaiseSchema>;

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) {
    throw new Error('Invalid monetary amount');
  }
  return Math.round(rupees * 100);
}

export function assertNonNegativeIntegerPaise(amountMinor: number, label = 'amountMinor'): number {
  if (!Number.isInteger(amountMinor) || amountMinor < 0) {
    throw new Error(`${label} must be a non-negative integer in minor units (paise)`);
  }
  return amountMinor;
}

export function formatInrFromPaise(amountMinor: number): string {
  if (!Number.isInteger(amountMinor)) {
    throw new Error('amountMinor must be an integer');
  }
  const rupees = amountMinor / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: amountMinor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}
