import { Injectable } from '@nestjs/common';

export type EmailProviderCode = 'ses' | 'sendgrid' | 'postmark' | 'smtp';

export interface EmailSendRequest {
  to: string;
  subject: string;
  textBody: string;
  htmlBody?: string;
}

export interface EmailSendResult {
  provider: EmailProviderCode;
  accepted: boolean;
  mode: 'live_dispatched' | 'config_required';
  messageId: string;
  statusCode?: number;
}

export interface EmailAdapter {
  readonly code: EmailProviderCode;
  isConfigured(): boolean;
  send(req: EmailSendRequest, fetchImpl?: typeof fetch): Promise<EmailSendResult>;
}

/**
 * Multi-provider Email adapter registry (Amazon SES, SendGrid, Postmark, SMTP/Mailpit).
 * Executes real HTTP sends for SendGrid/Postmark when credentials exist and reports
 * honest `config_required` otherwise (never fakes email delivery).
 */
@Injectable()
export class EmailAdapterRegistry {
  getStatuses() {
    return [
      { code: 'smtp' as const, label: 'SMTP / Mailpit (Local Dev)', configured: Boolean(process.env['SMTP_HOST']) },
      { code: 'ses' as const, label: 'Amazon SES', configured: Boolean(process.env['AWS_SES_REGION'] && process.env['AWS_ACCESS_KEY_ID']) },
      { code: 'sendgrid' as const, label: 'SendGrid', configured: Boolean(process.env['SENDGRID_API_KEY']) },
      { code: 'postmark' as const, label: 'Postmark', configured: Boolean(process.env['POSTMARK_SERVER_TOKEN']) },
    ];
  }

  getActiveProvider(): EmailProviderCode {
    if (process.env['AWS_SES_REGION'] && process.env['AWS_ACCESS_KEY_ID']) return 'ses';
    if (process.env['SENDGRID_API_KEY']) return 'sendgrid';
    if (process.env['POSTMARK_SERVER_TOKEN']) return 'postmark';
    return 'smtp';
  }

  async send(req: EmailSendRequest, fetchImpl: typeof fetch = fetch): Promise<EmailSendResult> {
    const fromEmail = process.env['SMTP_FROM'] ?? 'no-reply@campusos.local';

    if (process.env['SENDGRID_API_KEY']) {
      const res = await fetchImpl('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${process.env['SENDGRID_API_KEY']}`,
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: req.to }] }],
          from: { email: fromEmail },
          subject: req.subject,
          content: [
            { type: 'text/plain', value: req.textBody },
            ...(req.htmlBody ? [{ type: 'text/html', value: req.htmlBody }] : []),
          ],
        }),
        signal: AbortSignal.timeout(8_000),
      });
      return {
        provider: 'sendgrid',
        accepted: res.ok,
        mode: 'live_dispatched',
        messageId: res.headers?.get('x-message-id') ?? `sg-${Date.now()}`,
        statusCode: res.status,
      };
    }

    if (process.env['POSTMARK_SERVER_TOKEN']) {
      const res = await fetchImpl('https://api.postmarkapp.com/email', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-postmark-server-token': process.env['POSTMARK_SERVER_TOKEN'],
        },
        body: JSON.stringify({
          From: fromEmail,
          To: req.to,
          Subject: req.subject,
          TextBody: req.textBody,
          ...(req.htmlBody ? { HtmlBody: req.htmlBody } : {}),
        }),
        signal: AbortSignal.timeout(8_000),
      });
      return {
        provider: 'postmark',
        accepted: res.ok,
        mode: 'live_dispatched',
        messageId: `pm-${Date.now()}`,
        statusCode: res.status,
      };
    }

    // Amazon SES SigV4 API client and raw SMTP socket transport remain config_required until configured.
    return {
      provider: this.getActiveProvider(),
      accepted: false,
      mode: 'config_required',
      messageId: '',
    };
  }
}
