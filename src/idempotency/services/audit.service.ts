import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IdempotencyLog, IdempotencyLogDocument } from '../schemas/idempotency-log.schema';

@Injectable()
export class AuditService {
  constructor(
    @InjectModel(IdempotencyLog.name)
    private readonly logModel: Model<IdempotencyLogDocument>,
  ) {}

  async log(data: Partial<IdempotencyLog>): Promise<void> {
    try {
      // Fire and forget (almost) - we don't want to block the response
      const logEntry = new this.logModel({
        ...data,
        createdAt: new Date(),
      });
      await logEntry.save();
    } catch (error) {
      console.error('[Idempotency] Failed to write audit log:', error);
    }
  }
}
