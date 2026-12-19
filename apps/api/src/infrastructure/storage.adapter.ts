import { createHmac } from 'node:crypto';
import { Injectable } from '@nestjs/common';

export interface SignedUrlResult {
  objectKey: string;
  method: 'GET' | 'PUT';
  url: string;
  expiresAtIso: string;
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

/**
 * S3 / MinIO-compatible object storage adapter.
 * Tenant-prefixes every key (`org/<orgId>/...`) and never issues unsigned public URLs.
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
      endpointConfigured: Boolean(process.env['STORAGE_S3_ENDPOINT']),
      status: this.isConfigured() ? 'configured' : 'config_required',
    };
  }

  createSignedUrl(input: {
    organizationId: string;
    objectKey: string;
    method: 'GET' | 'PUT';
    expiresInSeconds?: number;
  }): SignedUrlResult {
    const cleanKey = input.objectKey
      .replace(/\\/g, '/')
      .replace(/\.\./g, '')
      .replace(/\/+/g, '/')
      .replace(/^\/+/, '');
    const tenantKey = `org/${input.organizationId}/${cleanKey}`;
    const ttl = Math.min(3600, Math.max(60, input.expiresInSeconds ?? 900));
    const expiresEpoch = Math.floor(Date.now() / 1000) + ttl;
    const expiresAtIso = new Date(expiresEpoch * 1000).toISOString();

    if (!this.isConfigured()) {
      return {
        objectKey: tenantKey,
        method: input.method,
        url: '',
        expiresAtIso,
        mode: 'not_configured',
      };
    }

    const endpoint = process.env['STORAGE_S3_ENDPOINT']!.replace(/\/+$/, '');
    const bucket = process.env['STORAGE_S3_BUCKET'] ?? 'campusos-files';
    const secret = process.env['STORAGE_S3_SECRET_KEY']!;
    const canonical = `${input.method}\n/${bucket}/${tenantKey}\n${expiresEpoch}`;
    const sig = createHmac('sha256', secret).update(canonical).digest('hex');
    const url = `${endpoint}/${bucket}/${tenantKey}?X-CampusOS-Expires=${expiresEpoch}&X-CampusOS-Signature=${sig}`;

    return {
      objectKey: tenantKey,
      method: input.method,
      url,
      expiresAtIso,
      mode: 's3_minio',
    };
  }
}
