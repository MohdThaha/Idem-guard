import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CacheService } from './services/cache.service';
import { LockService } from './services/lock.service';
import { AuditService } from './services/audit.service';
import { IdempotencyInterceptor } from './interceptors/idempotency.interceptor';
import { IdempotencyLog, IdempotencyLogSchema } from './schemas/idempotency-log.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: IdempotencyLog.name, schema: IdempotencyLogSchema },
    ]),
  ],
  providers: [
    CacheService,
    LockService,
    AuditService,
    IdempotencyInterceptor,
  ],
  exports: [CacheService, LockService, AuditService, IdempotencyInterceptor],
})
export class IdempotencyModule {}
