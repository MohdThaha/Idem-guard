import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader } from '@nestjs/swagger';
import { Idempotent } from '../idempotency/decorators/idempotent.decorator';
import { MockAuthGuard } from './mock-auth.guard';
import * as crypto from 'crypto';

@ApiTags('demo-idempotency')
@Controller('demo')
@UseGuards(MockAuthGuard)
export class DemoController {
  @Post('payments')
  @ApiOperation({ summary: 'Simulate a payment processing (idempotent)' })
  @ApiHeader({ name: 'Idempotency-Key', required: true, description: 'Unique key for the request' })
  @Idempotent()
  async createPayment(@Body() body: any) {
    console.log('[Demo] Handling payment request...');
    return {
      id: crypto.randomUUID(),
      status: 'PROCESSED',
      amount: body.amount,
      currency: body.currency,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('slow-payment')
  @ApiOperation({ summary: 'Simulate a slow payment processing (2s) to test concurrency' })
  @ApiHeader({ name: 'Idempotency-Key', required: true, description: 'Unique key for the request' })
  @Idempotent()
  async createSlowPayment(@Body() body: any) {
    console.log('[Demo] Handling slow payment request (2s)...');
    await new Promise((resolve) => setTimeout(resolve, 2000));
    return {
      id: crypto.randomUUID(),
      status: 'PROCESSED',
      amount: body.amount,
      timestamp: new Date().toISOString(),
    };
  }
}
