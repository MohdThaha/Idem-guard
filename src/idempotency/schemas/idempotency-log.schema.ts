import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type IdempotencyLogDocument = IdempotencyLog & Document;

@Schema({ timestamps: true })
export class IdempotencyLog {
  @Prop({ required: true, index: true })
  idempotencyKey: string;

  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true })
  route: string;

  @Prop({ required: true })
  method: string;

  @Prop({ required: true })
  requestHash: string;

  @Prop({ required: true })
  responseStatus: number;

  @Prop({ type: Object })
  responseSummary: any;

  @Prop({ required: true, enum: ['EXECUTED', 'REPLAYED'] })
  executionType: string;

  @Prop({ required: true })
  ttl: number;

  @Prop({ index: true })
  expiresAt: Date;
}

export const IdempotencyLogSchema = SchemaFactory.createForClass(IdempotencyLog);
// Index for automatic expiration if needed, or just for querying
IdempotencyLogSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
