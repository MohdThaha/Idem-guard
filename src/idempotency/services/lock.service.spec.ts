import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { LockService } from './lock.service';
import Redis from 'ioredis';

jest.mock('ioredis');

describe('LockService', () => {
  let service: LockService;
  let redisMock: any;

  beforeEach(async () => {
    redisMock = {
      set: jest.fn(),
      del: jest.fn(),
      quit: jest.fn(),
    };
    (Redis as unknown as jest.Mock).mockReturnValue(redisMock);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LockService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key, defaultValue) => defaultValue),
          },
        },
      ],
    }).compile();

    service = module.get<LockService>(LockService);
    service.onModuleInit();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('acquire', () => {
    it('should return true when lock is successfully acquired', async () => {
      redisMock.set.mockResolvedValue('OK');
      const result = await service.acquire('test-key');
      expect(result).toBe(true);
      expect(redisMock.set).toHaveBeenCalledWith(
        'lock:test-key',
        '1',
        'EX',
        30,
        'NX',
      );
    });

    it('should return false when lock is already held', async () => {
      redisMock.set.mockResolvedValue(null);
      const result = await service.acquire('test-key');
      expect(result).toBe(false);
    });
  });

  describe('release', () => {
    it('should delete the lock key', async () => {
      await service.release('test-key');
      expect(redisMock.del).toHaveBeenCalledWith('lock:test-key');
    });
  });
});
