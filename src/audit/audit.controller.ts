import { Controller, Get, Delete, Query, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam } from '@nestjs/swagger';
import { AuditService } from './audit.service';
import { MockAuthGuard } from '../demo/mock-auth.guard';

@ApiTags('idempotency-audit')
@Controller('idempotency')
@UseGuards(MockAuthGuard)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get('logs')
  @ApiOperation({ summary: 'Query all idempotency audit logs' })
  @ApiQuery({ name: 'userId', required: false })
  @ApiQuery({ name: 'route', required: false })
  @ApiQuery({ name: 'executionType', required: false, enum: ['EXECUTED', 'REPLAYED'] })
  async getLogs(@Query() query: any) {
    return this.auditService.findAll(query);
  }

  @Get('logs/:key')
  @ApiOperation({ summary: 'Inspect a specific idempotency key' })
  @ApiParam({ name: 'key', description: 'The Idempotency-Key' })
  async getLogByKey(@Param('key') key: string) {
    return this.auditService.findByKey(key);
  }

  @Delete('keys/:key')
  @ApiOperation({ summary: 'Manually invalidate an idempotency key' })
  async invalidateKey(@Param('key') key: string, @Query('userId') userId: string) {
    // In production, userId would come from JWT or be required for admin
    return this.auditService.invalidateKey(key, userId || 'test-user-123');
  }
}
