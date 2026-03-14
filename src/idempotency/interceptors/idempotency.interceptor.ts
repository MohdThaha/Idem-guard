import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import { IDEMPOTENCY_KEY, IdempotencyOptions } from '../decorators/idempotent.decorator';
import { CacheService } from '../services/cache.service';
import { LockService } from '../services/lock.service';
import { AuditService } from '../services/audit.service';
import * as crypto from 'crypto';

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(
    private reflector: Reflector,
    private cacheService: CacheService,
    private lockService: LockService,
    private auditService: AuditService,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<any>> {
    const request = context.switchToHttp().getRequest();
    const handler = context.getHandler();

    const options = this.reflector.get<IdempotencyOptions>(IDEMPOTENCY_KEY, handler);
    if (!options) {
      return next.handle();
    }

    const idempotencyKey = request.headers['idempotency-key'];
    if (!idempotencyKey) {
      throw new BadRequestException('Idempotency-Key header is missing');
    }

    const userId = request.user?.id || 'anonymous';
    const redisKey = `idempotency:${userId}:${idempotencyKey}`;
    const ttl = options.ttl || 86400;
    
    // 1. Check cache first
    const cachedResponse = await this.cacheService.get(redisKey);
    if (cachedResponse) {
      console.log(`[Idempotency] Cache HIT for key: ${idempotencyKey}`);
      
      // Async log REPLAYED
      this.auditService.log({
        idempotencyKey,
        userId,
        route: request.url,
        method: request.method,
        requestHash: this.hashRequestBody(request.body),
        responseStatus: cachedResponse.statusCode || 200,
        executionType: 'REPLAYED',
        ttl,
        expiresAt: new Date(Date.now() + ttl * 1000),
      });

      return of(cachedResponse.body);
    }

    // 2. Try to acquire lock for concurrent requests
    const lockAcquired = await this.lockService.acquire(redisKey);
    
    if (!lockAcquired) {
      console.log(`[Idempotency] Concurrent request detected for key: ${idempotencyKey}. Polling...`);
      return of(await this.waitForResult(redisKey));
    }

    console.log(`[Idempotency] Lock acquired for key: ${idempotencyKey}. Executing handler...`);

    try {
      return next.handle().pipe(
        tap(async (response) => {
          await this.cacheService.set(
            redisKey,
            {
              body: response,
              statusCode: 200,
              cachedAt: new Date(),
            },
            ttl,
          );
          
          // Async log EXECUTED
          this.auditService.log({
            idempotencyKey,
            userId,
            route: request.url,
            method: request.method,
            requestHash: this.hashRequestBody(request.body),
            responseStatus: 200,
            executionType: 'EXECUTED',
            ttl,
            responseSummary: response, // In production, we might want to trim this
            expiresAt: new Date(Date.now() + ttl * 1000),
          });

          console.log(`[Idempotency] Response cached and lock released for key: ${idempotencyKey}`);
          await this.lockService.release(redisKey);
        }),
      );
    } catch (error) {
      await this.lockService.release(redisKey);
      throw error;
    }
  }

  private hashRequestBody(body: any): string {
    return crypto.createHash('sha256').update(JSON.stringify(body || {})).digest('hex');
  }

  private async waitForResult(redisKey: string, maxWait = 3000): Promise<any> {
    const interval = 100;
    let elapsed = 0;

    while (elapsed < maxWait) {
      await this.sleep(interval);
      elapsed += interval;

      const cached = await this.cacheService.get(redisKey);
      if (cached) {
        console.log(`[Idempotency] Polling SUCCESS for key: ${redisKey}`);
        return cached.body;
      }
    }

    throw new ConflictException(
      'Another request is being processed for this key. Please retry in a moment.',
    );
  }

  private sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
