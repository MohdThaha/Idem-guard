import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditController } from './audit.controller';
import { AuditService } from './audit.service';
import { IdempotencyModule } from '../idempotency/idempotency.module';
import { IdempotencyLog, IdempotencyLogSchema } from '../idempotency/schemas/idempotency-log.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: IdempotencyLog.name, schema: IdempotencyLogSchema },
    ]),
    IdempotencyModule,
  ],
  controllers: [AuditController],
  providers: [AuditService],
})
export class AuditModule {}
