import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IdempotencyLog, IdempotencyLogDocument } from '../idempotency/schemas/idempotency-log.schema';
import { CacheService } from '../idempotency/services/cache.service';

@Injectable()
export class AuditService {
  constructor(
    @InjectModel(IdempotencyLog.name)
    private readonly logModel: Model<IdempotencyLogDocument>,
    private readonly cacheService: CacheService,
  ) {}

  async findAll(query: any) {
    const { userId, route, executionType, from, to, page = 1, limit = 20 } = query;
    const filter: any = {};

    if (userId) filter.userId = userId;
    if (route) filter.route = route;
    if (executionType) filter.executionType = executionType;
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }

    const logs = await this.logModel
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .exec();

    const total = await this.logModel.countDocuments(filter);

    return {
      data: logs,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findByKey(idempotencyKey: string) {
    const logs = await this.logModel.find({ idempotencyKey }).sort({ createdAt: -1 }).exec();
    if (!logs || logs.length === 0) {
      throw new NotFoundException(`No logs found for key: ${idempotencyKey}`);
    }
    return logs;
  }

  async invalidateKey(idempotencyKey: string, userId: string) {
    const redisKey = `idempotency:${userId}:${idempotencyKey}`;
    await this.cacheService.delete(redisKey);
    return { message: `Key ${idempotencyKey} invalidated for user ${userId}` };
  }
}
