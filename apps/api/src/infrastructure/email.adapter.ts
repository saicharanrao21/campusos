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
  mode: 'live_configured' | 'sandbox_log' | 'config_required';
  messageId: string;
}

export interface EmailAdapter {
  readonly code: EmailProviderCode;
  isConfigured(): boolean;
  send(req: EmailSendRequest): Promise<EmailSendResult>;
}

/**
 * Multi-provider Email adapter registry (Amazon SES, SendGrid, Postmark, SMTP/Mailpit).
 * Reports honest config status; never claims email delivery when credentials are missing.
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
}
