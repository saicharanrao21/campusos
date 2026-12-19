import { createHmac, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';

export type PaymentGatewayCode = 'razorpay' | 'cashfree' | 'payu' | 'phonepe' | 'billdesk';
export type PaymentLedgerDomain = 'school_fee_collection' | 'campusos_saas_billing';

export interface PaymentOrderRequest {
  domain: PaymentLedgerDomain;
  amountPaise: number;
  currency: 'INR';
  receiptRef: string;
  idempotencyKey: string;
  metadata?: Record<string, string>;
}

export interface PaymentOrderResponse {
  provider: PaymentGatewayCode;
  providerOrderId: string;
  domain: PaymentLedgerDomain;
  amountPaise: number;
  currency: 'INR';
  status: 'created' | 'sandbox_created';
  mode: 'live_configured' | 'sandbox_only';
}

export interface PaymentGatewayAdapter {
  readonly code: PaymentGatewayCode;
  readonly displayName: string;
  isLiveConfigured(): boolean;
  verifyWebhookSignature(rawBody: string, signatureHex: string, secret: string): boolean;
  describeReadiness(): {
    code: PaymentGatewayCode;
    displayName: string;
    status: 'live_configured' | 'config_required';
    supportsUpi: boolean;
    supportsCardsNetbanking: boolean;
    splitSettlementGated: boolean;
  };
}

function hmacVerifyHex(rawBody: string, signatureHex: string, secret: string): boolean {
  if (!signatureHex || !/^[a-f0-9]{64}$/i.test(signatureHex.trim())) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(signatureHex.trim(), 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

function buildGateway(
  code: PaymentGatewayCode,
  displayName: string,
  envKeys: string[],
): PaymentGatewayAdapter {
  return {
    code,
    displayName,
    isLiveConfigured: () => envKeys.every((k) => Boolean(process.env[k])),
    verifyWebhookSignature: hmacVerifyHex,
    describeReadiness: () => ({
      code,
      displayName,
      status: envKeys.every((k) => Boolean(process.env[k])) ? 'live_configured' : 'config_required',
      supportsUpi: true,
      supportsCardsNetbanking: true,
      splitSettlementGated: true,
    }),
  };
}

/**
 * Common PaymentGatewayAdapter registry keeping school fee collections and
 * CampusOS SaaS subscription billing strictly separated by ledger domain.
 * Never claims live payment readiness unless provider credentials are configured.
 */
@Injectable()
export class PaymentGatewayRegistry {
  private readonly adapters: Record<PaymentGatewayCode, PaymentGatewayAdapter> = {
    razorpay: buildGateway('razorpay', 'Razorpay', ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET']),
    cashfree: buildGateway('cashfree', 'Cashfree Payments', ['CASHFREE_APP_ID', 'CASHFREE_SECRET_KEY']),
    payu: buildGateway('payu', 'PayU', ['PAYU_MERCHANT_KEY', 'PAYU_MERCHANT_SALT']),
    phonepe: buildGateway('phonepe', 'PhonePe Payment Gateway', ['PHONEPE_MERCHANT_ID', 'PHONEPE_SALT_KEY']),
    billdesk: buildGateway('billdesk', 'BillDesk', ['BILLDESK_MERCHANT_ID', 'BILLDESK_SECRET_KEY']),
  };

  getAdapter(code: PaymentGatewayCode): PaymentGatewayAdapter {
    return this.adapters[code];
  }

  listReadiness() {
    return Object.values(this.adapters).map((a) => a.describeReadiness());
  }
}
