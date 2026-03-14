import { SetMetadata } from '@nestjs/common';

export const IDEMPOTENCY_KEY = 'idempotency';

export interface IdempotencyOptions {
  ttl?: number; // TTL in seconds
  scope?: 'user' | 'global';
}

export const Idempotent = (options: IdempotencyOptions = {}) =>
  SetMetadata(IDEMPOTENCY_KEY, {
    ttl: 86400, // Default 24 hours
    scope: 'user', // Default per-user scope
    ...options,
  });
