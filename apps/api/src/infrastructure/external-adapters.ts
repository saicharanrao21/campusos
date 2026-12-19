import { Injectable } from '@nestjs/common';
import { EmailAdapterRegistry } from './email.adapter.js';
import { PaymentGatewayRegistry } from './payment-gateway.adapter.js';
import { S3CompatibleStorageAdapter } from './storage.adapter.js';

export interface AdapterReadinessEntry {
  id: string;
  category:
    | 'payments'
    | 'sms_dlt'
    | 'whatsapp'
    | 'email'
    | 'push'
    | 'maps_gps'
    | 'biometric'
    | 'accounting'
    | 'storage'
    | 'video_lms'
    | 'regulatory';
  provider: string;
  status: 'live_configured' | 'sandbox_ready' | 'adapter_ready' | 'config_required' | 'gated_approval';
  notes: string;
}

@Injectable()
export class IntegrationRegistryService {
  constructor(
    private readonly payments: PaymentGatewayRegistry,
    private readonly email: EmailAdapterRegistry,
    private readonly storage: S3CompatibleStorageAdapter,
  ) {}

  getFullReadinessCatalog(): AdapterReadinessEntry[] {
    const entries: AdapterReadinessEntry[] = [];

    for (const p of this.payments.listReadiness()) {
      entries.push({
        id: `pay-${p.code}`,
        category: 'payments',
        provider: p.displayName,
        status: p.status === 'live_configured' ? 'live_configured' : 'config_required',
        notes: 'School fee & SaaS billing strictly segregated. Split settlement/Route gated pending KYC & RBI review.',
      });
    }

    const smsProviders: [string, string, string[]][] = [
      ['msg91', 'MSG91 (TRAI DLT)', ['MSG91_AUTH_KEY', 'MSG91_SENDER_ID']],
      ['gupshup', 'Gupshup SMS (TRAI DLT)', ['GUPSHUP_SMS_API_KEY']],
      ['routemobile', 'Route Mobile (TRAI DLT)', ['ROUTEMOBILE_USERNAME', 'ROUTEMOBILE_PASSWORD']],
      ['valuefirst', 'ValueFirst (TRAI DLT)', ['VALUEFIRST_API_KEY']],
    ];
    for (const [id, name, keys] of smsProviders) {
      entries.push({
        id: `sms-${id}`,
        category: 'sms_dlt',
        provider: name,
        status: keys.every((k) => Boolean(process.env[k])) ? 'live_configured' : 'config_required',
        notes: 'Requires approved TRAI DLT Entity, Header, and Template IDs.',
      });
    }

    const waProviders: [string, string, string[]][] = [
      ['meta', 'Meta WhatsApp Cloud API', ['META_WA_TOKEN', 'META_WA_PHONE_NUMBER_ID']],
      ['gupshup', 'Gupshup WhatsApp BSP', ['GUPSHUP_WA_API_KEY']],
      ['aisensy', 'AiSensy', ['AISENSY_API_KEY']],
      ['interakt', 'Interakt', ['INTERAKT_API_KEY']],
    ];
    for (const [id, name, keys] of waProviders) {
      entries.push({
        id: `wa-${id}`,
        category: 'whatsapp',
        provider: name,
        status: keys.every((k) => Boolean(process.env[k])) ? 'live_configured' : 'config_required',
        notes: 'Official opt-in template APIs only; no unofficial automation.',
      });
    }

    for (const em of this.email.getStatuses()) {
      entries.push({
        id: `email-${em.code}`,
        category: 'email',
        provider: em.label,
        status: em.configured ? 'live_configured' : 'config_required',
        notes: 'SPF/DKIM/DMARC required for production sender domains.',
      });
    }

    entries.push(
      {
        id: 'push-fcm',
        category: 'push',
        provider: 'Firebase Cloud Messaging (FCM)',
        status: process.env['FCM_SERVICE_ACCOUNT_JSON'] ? 'live_configured' : 'config_required',
        notes: 'Device token registration table and API route ready.',
      },
      {
        id: 'push-apns',
        category: 'push',
        provider: 'Apple Push Notification service (APNs)',
        status: process.env['APNS_KEY_ID'] ? 'live_configured' : 'config_required',
        notes: 'Requires Apple Developer Team & iOS target signing.',
      },
      {
        id: 'maps-google',
        category: 'maps_gps',
        provider: 'Google Maps Platform',
        status: process.env['GOOGLE_MAPS_API_KEY'] ? 'live_configured' : 'config_required',
        notes: 'Vector route map live in Web/Flutter; live tiles await key.',
      },
      {
        id: 'maps-mapbox',
        category: 'maps_gps',
        provider: 'Mapbox / HERE / AIS-140 OEM',
        status: process.env['MAPBOX_ACCESS_TOKEN'] ? 'live_configured' : 'config_required',
        notes: 'Hardware GPS feed adapters require OEM protocol credentials.',
      },
      {
        id: 'bio-zkteco',
        category: 'biometric',
        provider: 'ZKTeco / eSSL (via .NET Edge Agent)',
        status: 'adapter_ready',
        notes: 'HMAC edge ingestion API verified; physical model/firmware lab testing required.',
      },
      {
        id: 'acc-tally',
        category: 'accounting',
        provider: 'TallyPrime XML Bridge',
        status: 'adapter_ready',
        notes: 'XML export endpoint live; LAN bridge connector packaged in Edge Agent.',
      },
      {
        id: 'storage-s3',
        category: 'storage',
        provider: 'S3-Compatible Object Storage / MinIO',
        status: this.storage.isConfigured() ? 'live_configured' : 'config_required',
        notes: 'Tenant-prefixed HMAC-signed URLs ready when STORAGE_S3_* vars are supplied.',
      },
      {
        id: 'lms-video',
        category: 'video_lms',
        provider: 'Google Meet / Microsoft Teams / Zoom',
        status: 'config_required',
        notes: 'Meeting link storage live; OAuth sync requires customer tenant app keys.',
      },
      {
        id: 'reg-udise',
        category: 'regulatory',
        provider: 'UDISE+ / CBSE / State Exports',
        status: 'gated_approval',
        notes: 'CSV schema exports ready; verify current official board schema prior to filing.',
      },
    );

    return entries;
  }

  async dispatchSmsDlt(
    input: { toE164: string; dltTemplateId: string; message: string },
    fetchImpl: typeof fetch = fetch,
  ): Promise<{ mode: 'live_dispatched' | 'config_required'; provider: string; accepted: boolean }> {
    const authKey = process.env['MSG91_AUTH_KEY'];
    const senderId = process.env['MSG91_SENDER_ID'];
    if (!authKey || !senderId) {
      return { mode: 'config_required', provider: 'msg91', accepted: false };
    }
    const res = await fetchImpl('https://control.msg91.com/api/v5/flow/', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authkey: authKey },
      body: JSON.stringify({
        template_id: input.dltTemplateId,
        sender: senderId,
        recipients: [{ mobiles: input.toE164.replace(/^\+/, ''), message: input.message }],
      }),
      signal: AbortSignal.timeout(8_000),
    });
    return { mode: 'live_dispatched', provider: 'msg91', accepted: res.ok };
  }

  async dispatchWhatsAppTemplate(
    input: { toE164: string; templateName: string; localeCode: string },
    fetchImpl: typeof fetch = fetch,
  ): Promise<{ mode: 'live_dispatched' | 'config_required'; provider: string; accepted: boolean }> {
    const token = process.env['META_WA_TOKEN'];
    const phoneId = process.env['META_WA_PHONE_NUMBER_ID'];
    if (!token || !phoneId) {
      return { mode: 'config_required', provider: 'meta_whatsapp', accepted: false };
    }
    const res = await fetchImpl(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: input.toE164.replace(/^\+/, ''),
        type: 'template',
        template: { name: input.templateName, language: { code: input.localeCode } },
      }),
      signal: AbortSignal.timeout(8_000),
    });
    return { mode: 'live_dispatched', provider: 'meta_whatsapp', accepted: res.ok };
  }
}
