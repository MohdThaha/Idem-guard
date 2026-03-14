import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { IdempotencyInterceptor } from './idempotency.interceptor';
import { CacheService } from '../services/cache.service';
import { LockService } from '../services/lock.service';
import { AuditService } from '../services/audit.service';
import { of } from 'rxjs';
import { BadRequestException } from '@nestjs/common';

describe('IdempotencyInterceptor', () => {
  let interceptor: IdempotencyInterceptor;
  let cacheService: jest.Mocked<CacheService>;
  let lockService: jest.Mocked<LockService>;
  let auditService: jest.Mocked<AuditService>;
  let reflector: jest.Mocked<Reflector>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IdempotencyInterceptor,
        {
          provide: CacheService,
          useValue: { get: jest.fn(), set: jest.fn() },
        },
        {
          provide: LockService,
          useValue: { acquire: jest.fn(), release: jest.fn() },
        },
        {
          provide: AuditService,
          useValue: { log: jest.fn() },
        },
        {
          provide: Reflector,
          useValue: { get: jest.fn() },
        },
      ],
    }).compile();

    interceptor = module.get<IdempotencyInterceptor>(IdempotencyInterceptor);
    cacheService = module.get(CacheService);
    lockService = module.get(LockService);
    auditService = module.get(AuditService);
    reflector = module.get(Reflector);
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  it('should pass through if @Idempotent decorator is not present', async () => {
    reflector.get.mockReturnValue(null);
    const context = {
      getHandler: jest.fn(),
      switchToHttp: jest.fn().mockReturnThis(),
      getRequest: jest.fn(),
    } as any;
    const next = { handle: jest.fn().mockReturnValue(of('data')) };

    await interceptor.intercept(context, next);
    expect(next.handle).toHaveBeenCalled();
  });

  it('should throw BadRequestException if Idempotency-Key header is missing', async () => {
    reflector.get.mockReturnValue({ ttl: 3600 });
    const context = {
      getHandler: jest.fn(),
      switchToHttp: jest.fn().mockReturnThis(),
      getRequest: jest.fn().mockReturnValue({ headers: {} }),
    } as any;
    const next = { handle: jest.fn() };

    await expect(interceptor.intercept(context, next)).rejects.toThrow(BadRequestException);
  });

  it('should return cached response on cache HIT', async () => {
    reflector.get.mockReturnValue({ ttl: 3600 });
    const context = {
      getHandler: jest.fn(),
      switchToHttp: jest.fn().mockReturnThis(),
      getRequest: jest.fn().mockReturnValue({ 
        headers: { 'idempotency-key': 'key1' },
        url: '/test',
        method: 'POST',
        user: { id: 'user1' }
      }),
    } as any;
    const next = { handle: jest.fn() };
    cacheService.get.mockResolvedValue({ body: { cached: true }, statusCode: 200 });

    const result = await interceptor.intercept(context, next);
    const resValue = await result.toPromise();

    expect(resValue).toEqual({ cached: true });
    expect(cacheService.get).toHaveBeenCalledWith('idempotency:user1:key1');
    expect(auditService.log).toHaveBeenCalledWith(expect.objectContaining({ executionType: 'REPLAYED' }));
  });
});
