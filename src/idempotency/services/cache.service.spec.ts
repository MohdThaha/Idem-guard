import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { CacheService } from './cache.service';
import Redis from 'ioredis';

jest.mock('ioredis');

describe('CacheService', () => {
  let service: CacheService;
  let redisMock: any;

  beforeEach(async () => {
    redisMock = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
      quit: jest.fn(),
    };
    (Redis as unknown as jest.Mock).mockReturnValue(redisMock);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CacheService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key, defaultValue) => defaultValue),
          },
        },
      ],
    }).compile();

    service = module.get<CacheService>(CacheService);
    service.onModuleInit();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('get', () => {
    it('should return parsed data when key exists', async () => {
      const mockData = { body: { success: true } };
      redisMock.get.mockResolvedValue(JSON.stringify(mockData));
      const result = await service.get('test-key');
      expect(result).toEqual(mockData);
      expect(redisMock.get).toHaveBeenCalledWith('test-key');
    });

    it('should return null when key does not exist', async () => {
      redisMock.get.mockResolvedValue(null);
      const result = await service.get('test-key');
      expect(result).toBeNull();
    });
  });

  describe('set', () => {
    it('should store stringified data with TTL', async () => {
      const mockData = { body: { success: true } };
      await service.set('test-key', mockData, 3600);
      expect(redisMock.set).toHaveBeenCalledWith(
        'test-key',
        JSON.stringify(mockData),
        'EX',
        3600,
      );
    });
  });
});
