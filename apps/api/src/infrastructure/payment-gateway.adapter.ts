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
  createOrder(req: PaymentOrderRequest, fetchImpl?: typeof fetch): Promise<PaymentOrderResponse>;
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
  const isConfigured = () => envKeys.every((k) => Boolean(process.env[k]));
  return {
    code,
    displayName,
    isLiveConfigured: isConfigured,
    async createOrder(req, fetchImpl = fetch) {
      if (!isConfigured() || process.env['NODE_ENV'] !== 'production') {
        return {
          provider: code,
          providerOrderId: `ord_sbx_${code}_${req.idempotencyKey.slice(0, 12)}`,
          domain: req.domain,
          amountPaise: req.amountPaise,
          currency: 'INR',
          status: 'sandbox_created',
          mode: 'sandbox_only',
        };
      }
      if (code === 'razorpay') {
        const auth = Buffer.from(`${process.env['RAZORPAY_KEY_ID']}:${process.env['RAZORPAY_KEY_SECRET']}`).toString('base64');
        const res = await fetchImpl('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Basic ${auth}`,
          },
          body: JSON.stringify({
            amount: req.amountPaise,
            currency: 'INR',
            receipt: req.receiptRef.slice(0, 40),
            notes: { ...(req.metadata ?? {}), ledgerDomain: req.domain },
          }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!res.ok) throw new Error(`Razorpay order API failed with HTTP ${res.status}`);
        const json = (await res.json()) as { id?: string };
        return {
          provider: code,
          providerOrderId: json.id ?? `ord_${code}_${Date.now()}`,
          domain: req.domain,
          amountPaise: req.amountPaise,
          currency: 'INR',
          status: 'created',
          mode: 'live_configured',
        };
      }
      if (code === 'cashfree') {
        const res = await fetchImpl('https://api.cashfree.com/pg/orders', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-client-id': process.env['CASHFREE_APP_ID'] ?? '',
            'x-client-secret': process.env['CASHFREE_SECRET_KEY'] ?? '',
            'x-api-version': '2023-08-01',
          },
          body: JSON.stringify({
            order_id: req.receiptRef.slice(0, 45),
            order_amount: req.amountPaise / 100,
            order_currency: 'INR',
          }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!res.ok) throw new Error(`Cashfree order API failed with HTTP ${res.status}`);
        const json = (await res.json()) as { cf_order_id?: string | number };
        return {
          provider: code,
          providerOrderId: String(json.cf_order_id ?? req.receiptRef),
          domain: req.domain,
          amountPaise: req.amountPaise,
          currency: 'INR',
          status: 'created',
          mode: 'live_configured',
        };
      }
      // PayU / PhonePe / BillDesk redirect-form signing contracts remain sandbox-gated until vendor keys exist.
      return {
        provider: code,
        providerOrderId: `ord_sbx_${code}_${req.idempotencyKey.slice(0, 12)}`,
        domain: req.domain,
        amountPaise: req.amountPaise,
        currency: 'INR',
        status: 'sandbox_created',
        mode: 'sandbox_only',
      };
    },
    verifyWebhookSignature: hmacVerifyHex,
    describeReadiness: () => ({
      code,
      displayName,
      status: isConfigured() ? 'live_configured' : 'config_required',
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
