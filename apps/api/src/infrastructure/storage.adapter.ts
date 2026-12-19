import { createHash, createHmac } from 'node:crypto';
import { Injectable } from '@nestjs/common';

export interface SignedUrlResult {
  objectKey: string;
  method: 'GET' | 'PUT';
  url: string;
  expiresAtIso: string;
  signatureScheme: 'AWS4-HMAC-SHA256' | 'none';
  mode: 's3_minio' | 'not_configured';
}

export interface ObjectStorageAdapter {
  readonly provider: 's3_compatible';
  isConfigured(): boolean;
  createSignedUrl(input: {
    organizationId: string;
    objectKey: string;
    method: 'GET' | 'PUT';
    expiresInSeconds?: number;
  }): SignedUrlResult;
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data: string): string {
  return createHash('sha256').update(data, 'utf8').digest('hex');
}

function awsUriEncode(input: string, encodeSlash = true): string {
  return encodeURIComponent(input)
    .replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%2F/g, encodeSlash ? '%2F' : '/');
}

/**
 * Standards-compliant AWS SigV4 (AWS4-HMAC-SHA256) presigned URL adapter
 * compatible with AWS S3, MinIO, Cloudflare R2, and DigitalOcean Spaces.
 * Tenant-prefixes every key (`org/<orgId>/...`) and blocks path traversal.
 */
@Injectable()
export class S3CompatibleStorageAdapter implements ObjectStorageAdapter {
  readonly provider = 's3_compatible' as const;

  isConfigured(): boolean {
    return Boolean(
      process.env['STORAGE_S3_ENDPOINT'] &&
        process.env['STORAGE_S3_ACCESS_KEY'] &&
        process.env['STORAGE_S3_SECRET_KEY'],
    );
  }

  getStatus() {
    return {
      provider: this.provider,
      bucket: process.env['STORAGE_S3_BUCKET'] ?? 'campusos-files',
      region: process.env['STORAGE_S3_REGION'] ?? 'ap-south-1',
      signatureScheme: 'AWS4-HMAC-SHA256',
      endpointConfigured: Boolean(process.env['STORAGE_S3_ENDPOINT']),
      status: this.isConfigured() ? 'configured' : 'config_required',
    };
  }

  createSignedUrl(input: {
    organizationId: string;
    objectKey: string;
    method: 'GET' | 'PUT';
    expiresInSeconds?: number;
    now?: Date;
  }): SignedUrlResult {
    const cleanKey = input.objectKey
      .replace(/\\/g, '/')
      .replace(/\.\./g, '')
      .replace(/\/+/g, '/')
      .replace(/^\/+/, '');
    const tenantKey = `org/${input.organizationId}/${cleanKey}`;
    const ttl = Math.min(3600, Math.max(60, input.expiresInSeconds ?? 900));
    const now = input.now ?? new Date();
    const expiresAtIso = new Date(now.getTime() + ttl * 1000).toISOString();

    if (!this.isConfigured()) {
      return {
        objectKey: tenantKey,
        method: input.method,
        url: '',
        expiresAtIso,
        signatureScheme: 'none',
        mode: 'not_configured',
      };
    }

    const endpointRaw = process.env['STORAGE_S3_ENDPOINT']!.replace(/\/+$/, '');
    const parsed = new URL(endpointRaw);
    const bucket = process.env['STORAGE_S3_BUCKET'] ?? 'campusos-files';
    const region = process.env['STORAGE_S3_REGION'] ?? 'ap-south-1';
    const accessKey = process.env['STORAGE_S3_ACCESS_KEY']!;
    const secretKey = process.env['STORAGE_S3_SECRET_KEY']!;

    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
    const basePath = parsed.pathname.replace(/\/+$/, '');
    const canonicalUri = `${basePath}/${awsUriEncode(bucket, true)}/${awsUriEncode(tenantKey, false)}`;

    const queryParams: [string, string][] = [
      ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
      ['X-Amz-Credential', `${accessKey}/${credentialScope}`],
      ['X-Amz-Date', amzDate],
      ['X-Amz-Expires', String(ttl)],
      ['X-Amz-SignedHeaders', 'host'],
    ];
    queryParams.sort(([a], [b]) => a.localeCompare(b));
    const canonicalQuery = queryParams
      .map(([k, v]) => `${awsUriEncode(k, true)}=${awsUriEncode(v, true)}`)
      .join('&');

    const canonicalHeaders = `host:${parsed.host}\n`;
    const canonicalRequest = [
      input.method,
      canonicalUri,
      canonicalQuery,
      canonicalHeaders,
      'host',
      'UNSIGNED-PAYLOAD',
    ].join('\n');

    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join('\n');

    const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, region);
    const kService = hmacSha256(kRegion, 's3');
    const kSigning = hmacSha256(kService, 'aws4_request');
    const signature = createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

    const url = `${parsed.origin}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;

    return {
      objectKey: tenantKey,
      method: input.method,
      url,
      expiresAtIso,
      signatureScheme: 'AWS4-HMAC-SHA256',
      mode: 's3_minio',
    };
  }
}
