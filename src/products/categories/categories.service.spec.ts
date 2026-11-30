/// <reference types="jest" />
import { Test, TestingModule } from '@nestjs/testing';
import type { CategoriesService as CategoriesServiceType } from './categories.service';
import 'tsconfig-paths/register';

const mockPrisma: any = {
  category: {
    findMany: jest.fn().mockResolvedValue([]),
    findUnique: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({
      id: 'c1',
      name: 'Cat1',
      slug: 'cat1',
      photo: null,
      parentId: null,
      sortOrder: 0,
    }),
    update: jest.fn().mockResolvedValue({
      id: 'c1',
      name: 'Cat1',
      slug: 'cat1',
      photo: null,
      parentId: null,
      sortOrder: 0,
    }),
    delete: jest.fn().mockResolvedValue({}),
  },
};

const mockRedis: any = {
  get: jest.fn(),
  set: jest.fn(),
  clearCacheByPrefix: jest.fn().mockResolvedValue(undefined),
  del: jest.fn(),
};

const mockAudit: any = {
  log: jest.fn().mockResolvedValue(undefined),
};

let CategoriesServiceFactory: new (...args: any[]) => any;
let PrismaServiceToken: any;
let RedisServiceToken: any;
let AuditServiceToken: any;

beforeAll(async () => {
  jest.doMock('../../prisma/prisma.service', () => ({
    PrismaService: jest.fn(),
  }));
  jest.doMock('../../redis/redis.service', () => ({
    RedisService: jest.fn(),
  }));
  jest.doMock('src/audit/audit.service', () => ({
    AuditService: jest.fn(),
  }));

  await jest.isolateModulesAsync(async () => {
    const prisma = await import('../../prisma/prisma.service');
    const redis = await import('../../redis/redis.service');
    const audit = await import('src/audit/audit.service');

    CategoriesServiceFactory = (await import('./categories.service'))
      .CategoriesService;
    PrismaServiceToken = jest.mocked(prisma.PrismaService);
    RedisServiceToken = jest.mocked(redis.RedisService);
    AuditServiceToken = jest.mocked(audit.AuditService);
  });

  PrismaServiceToken.mockImplementation(() => mockPrisma);
  RedisServiceToken.mockImplementation(() => mockRedis);
  AuditServiceToken.mockImplementation(() => mockAudit);
});

afterAll(() => {
  PrismaServiceToken.mockReset();
  RedisServiceToken.mockReset();
  AuditServiceToken.mockReset();
});

describe('CategoriesService', () => {
  let service: CategoriesServiceType;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoriesServiceFactory as any,
        { provide: PrismaServiceToken, useValue: mockPrisma },
        { provide: RedisServiceToken, useValue: mockRedis },
        { provide: AuditServiceToken, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<CategoriesServiceType>(
      CategoriesServiceFactory as any,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('categoriesFlat returns cached when redis has value', async () => {
    const cached = {
      data: [{ id: 'c1', name: 'Cat1', photo: 'https://cdn.example.com/c1.jpg' }],
      meta: { count: 1, page: 1, limit: 10, totalPages: 1 },
    };
    (mockRedis.get as jest.Mock).mockResolvedValueOnce(cached);

    const res = await service.categoriesFlat({ page: 1, limit: 10 } as any);
    expect(mockRedis.get).toHaveBeenCalled();
    expect(res).toBe(cached);
  });

  it('createCategory saves photo and invalidates caches', async () => {
    const dto = {
      name: 'New',
      slug: 'new',
      photo: '  https://cdn.example.com/cat.jpg  ',
    } as any;
    const user = { sub: '1', role: 'SUPERADMIN' } as any;
    const res = await service.createCategory(user, dto, '127.0.0.1');

    expect(mockPrisma.category.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'New',
        photo: 'https://cdn.example.com/cat.jpg',
        parentId: null,
        sortOrder: 0,
      }),
    });
    expect(mockRedis.clearCacheByPrefix).toHaveBeenCalledWith('categories');
    expect(res).toHaveProperty('id', 'c1');
  });

  it('updateCategory updates and clears photo', async () => {
    const user = { sub: '1', role: 'SUPERADMIN' } as any;
    (mockPrisma.category.findUnique as jest.Mock).mockResolvedValue({
      id: 'c1',
      name: 'Cat1',
      slug: 'cat1',
      photo: 'https://cdn.example.com/old.jpg',
      parentId: null,
      sortOrder: 0,
    });

    await service.updateCategory(
      user,
      'c1',
      { photo: 'https://cdn.example.com/new.jpg' },
      '127.0.0.1',
    );
    expect(mockPrisma.category.update).toHaveBeenCalledWith({
      where: { id: 'c1' },
      data: expect.objectContaining({
        photo: 'https://cdn.example.com/new.jpg',
      }),
    });

    await service.updateCategory(user, 'c1', { photo: '' }, '127.0.0.1');
    expect(mockPrisma.category.update).toHaveBeenLastCalledWith({
      where: { id: 'c1' },
      data: expect.objectContaining({
        photo: null,
      }),
    });
  });

  it('categoryTree and categoriesFlat include photo across category, sub-category, and super-sub-category', async () => {
    const rows = [
      {
        id: 'cat-0',
        name: 'Gifts',
        slug: 'gifts',
        photo: 'https://cdn.example.com/gifts.jpg',
        parentId: null,
        sortOrder: 1,
      },
      {
        id: 'cat-1',
        name: 'For Her',
        slug: 'for-her',
        photo: 'https://cdn.example.com/for-her.jpg',
        parentId: 'cat-0',
        sortOrder: 1,
      },
      {
        id: 'cat-2',
        name: 'Jewelry',
        slug: 'jewelry',
        photo: 'https://cdn.example.com/jewelry.jpg',
        parentId: 'cat-1',
        sortOrder: 1,
      },
    ];
    (mockRedis.get as jest.Mock).mockResolvedValue(null);
    (mockPrisma.category.findMany as jest.Mock).mockResolvedValue(rows);

    const treeRes = await service.categoryTree({ page: 1, limit: 10 } as any);
    expect(treeRes.data[0].photo).toBe('https://cdn.example.com/gifts.jpg');
    expect(treeRes.data[0].children[0].photo).toBe(
      'https://cdn.example.com/for-her.jpg',
    );
    expect(treeRes.data[0].children[0].children[0].photo).toBe(
      'https://cdn.example.com/jewelry.jpg',
    );

    const flatRes = await service.categoriesFlat({ page: 1, limit: 10 } as any);
    expect(flatRes.data).toHaveLength(3);
    expect(flatRes.data.map((c) => ({ level: c.level, photo: c.photo }))).toEqual([
      { level: 0, photo: 'https://cdn.example.com/gifts.jpg' },
      { level: 1, photo: 'https://cdn.example.com/for-her.jpg' },
      { level: 2, photo: 'https://cdn.example.com/jewelry.jpg' },
    ]);
  });
});
