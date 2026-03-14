# idem-guard

**idem-guard** is a professional NestJS interceptor that makes any endpoint idempotent with a single `@Idempotent()` decorator. It ensures that duplicate requests—whether from network retries, double-clicks, or distributed system retries—execute your handler exactly once.

## 🚀 Key Features
- **Atomic Locking**: Uses Redis `SET NX EX` to prevent race conditions during concurrent duplicate requests.
- **Response Caching**: Stores and replays successful responses from Redis with configurable TTL.
- **MongoDB Audit Log**: Persistent, non-blocking audit trail of every idempotent operation.
- **Query API**: REST endpoints to inspect logs and manually invalidate keys.
- **Swagger Integration**: Built-in API documentation.

## 📐 How It Works

### Happy Path — First Request
```mermaid
sequenceDiagram
    participant Client
    participant IdemGuard
    participant Redis
    participant Handler
    participant MongoDB

    Client->>IdemGuard: POST /payments (Idempotency-Key: abc-123)
    IdemGuard->>Redis: GET idempotency:user-1:abc-123 (Check Cache)
    Redis-->>IdemGuard: null (MISS)
    IdemGuard->>Redis: SET lock:abc-123 NX EX 30 (Acquire Lock)
    Redis-->>IdemGuard: OK (Acquired)
    IdemGuard->>Handler: Execute Logic
    Handler-->>IdemGuard: { id: "pay_123", status: "success" }
    IdemGuard->>Redis: SET idempotency:user-1:abc-123 {body...} EX 86400
    IdemGuard->>Redis: DEL lock:abc-123 (Release Lock)
    IdemGuard-)MongoDB: Log EXECUTED (Async)
    IdemGuard-->>Client: { id: "pay_123", status: "success" }
```

### Concurrent Duplicate — Simultaneous Requests
```mermaid
sequenceDiagram
    participant Client A
    participant Client B
    participant IdemGuard
    participant Redis
    participant Handler

    Client A->>IdemGuard: POST /payments (Key: abc-123)
    Client B->>IdemGuard: POST /payments (Key: abc-123)
    IdemGuard->>Redis: A: SET lock:abc-123 NX (Success)
    IdemGuard->>Redis: B: SET lock:abc-123 NX (Fail)
    IdemGuard->>Handler: A: Executing...
    IdemGuard->>IdemGuard: B: Polling for cache every 100ms...
    Handler-->>IdemGuard: A: Done
    IdemGuard->>Redis: A: Cache result & Release lock
    IdemGuard->>IdemGuard: B: Poll hits cache!
    IdemGuard-->>Client A: { id: "pay_123" }
    IdemGuard-->>Client B: { id: "pay_123" }
```

## 🛠️ Installation

```bash
npm install idem-guard
```
*(Note: Dependencies include `ioredis`, `@nestjs/mongoose`, and `mongoose`)*

## 📖 Usage

### 1. Register IdempotencyModule
```typescript
@Module({
  imports: [
    IdempotencyModule,
    AuditModule, // Optional: for the query API
  ],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: IdempotencyInterceptor,
    },
  ],
})
export class AppModule {}
```

### 2. Decorate Your Endpoints
```typescript
@Controller('payments')
export class PaymentController {
  @Post()
  @Idempotent({ ttl: 86400 }) // 24 hour idempotency
  async charge(@Body() body: any) {
    return this.paymentService.process(body);
  }
}
```

## 🔗 Integration with `saga-orchestrator`
This project is part of a reliability trilogy. When used with `saga-orchestrator`:
1. The Orchestrator automatically generates a unique `Idempotency-Key` for every step retry.
2. `idem-guard` intercepts retries and returns the original success response if the step already succeeded.
3. This guarantees that payments are never charged twice and orders are never duplicated.

## 📜 Audit API
- `GET /idempotency/logs`: Query all logs with filters (`userId`, `route`, `executionType`).
- `GET /idempotency/logs/:key`: Inspect the history of a specific key.
- `DELETE /idempotency/keys/:key`: Manually invalidate a key from Redis.

## 🧪 Testing

```bash
# Unit tests
npm run test

# Concurrency manual test (requires Docker)
powershell -File .\test-concurrency.ps1
```
