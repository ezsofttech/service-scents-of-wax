import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { MediaLibraryService } from '../products/media-library/media-library.service';
import { AwsS3Provider } from './providers/aws-s3.provider';
import { UploadsService } from './uploads.service';

describe('UploadsService', () => {
  let service: UploadsService;

  const mockProvider = {
    uploadFile: jest.fn().mockResolvedValue(undefined),
    deleteFile: jest.fn().mockResolvedValue(undefined),
    listFiles: jest.fn().mockResolvedValue([]),
    getPresignedUrl: jest.fn(),
  };

  const mockConfig = {
    get: jest.fn((key: string, defaultVal?: string) =>
      key === 'STORAGE_BUCKET_NAME' ? 'test-bucket' : defaultVal,
    ),
    getOrThrow: jest.fn((key: string) =>
      key === 'AWS_PREFIX_URL'
        ? 'https://cdn.example.com'
        : key === 'AWS_REGION'
          ? 'ap-south-1'
          : '',
    ),
  };

  const mockMediaLibrary = {
    create: jest.fn().mockResolvedValue({ id: 'm1' }),
  };

  const mockAudit = {
    log: jest.fn().mockResolvedValue(undefined),
  };

  const sampleFile = {
    originalname: 'category-banner.png',
    mimetype: 'image/png',
    size: 1024,
    buffer: Buffer.from('test-image'),
  } as Express.Multer.File;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UploadsService,
        { provide: AwsS3Provider, useValue: mockProvider },
        { provide: ConfigService, useValue: mockConfig },
        { provide: MediaLibraryService, useValue: mockMediaLibrary },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<UploadsService>(UploadsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('adminUploadCategoryFile uploads to categories/og-, creates media library entry, and logs audit', async () => {
    const res = await service.adminUploadCategoryFile(sampleFile, {
      userId: 'u1',
      ip: '127.0.0.1',
    });

    expect(res.key).toMatch(/^categories\/og-[a-f0-9]{16}__\d+-category-banner\.png$/);
    expect(res.url).toBe(`https://cdn.example.com/${res.key}`);
    expect(mockProvider.uploadFile).toHaveBeenCalledWith(
      'test-bucket',
      res.key,
      sampleFile.buffer,
      'image/png',
    );
    expect(mockMediaLibrary.create).toHaveBeenCalledWith(
      { sub: 'u1' },
      {
        url: res.url,
        key: res.key,
        mimeType: 'image/png',
        size: '1024',
      },
      '127.0.0.1',
    );
    expect(mockAudit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'u1',
        action: 'uploads.admin-category-file.upload',
        resource: 'Upload',
        resourceId: res.key,
      }),
    );
  });

  it('adminListCategoryFiles, adminGetCategoryFile, adminReplaceCategoryFile, and adminDeleteCategoryFile work for categories/og- keys', async () => {
    const key = 'categories/og-0123456789abcdef__123-cat.png';
    mockProvider.listFiles.mockResolvedValueOnce([key]);

    const list = await service.adminListCategoryFiles();
    expect(mockProvider.listFiles).toHaveBeenCalledWith(
      'test-bucket',
      'categories/og-',
    );
    expect(list).toEqual([
      { key, url: `https://cdn.example.com/${key}` },
    ]);

    const got = await service.adminGetCategoryFile(key);
    expect(got).toEqual({ key, url: `https://cdn.example.com/${key}` });

    const replaced = await service.adminReplaceCategoryFile(key, sampleFile, {
      userId: 'u1',
      ip: '127.0.0.1',
    });
    expect(replaced).toEqual({ key, url: `https://cdn.example.com/${key}` });
    expect(mockAudit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'uploads.admin-category-file.replace',
        resourceId: key,
      }),
    );

    const deleted = await service.adminDeleteCategoryFile(key, {
      userId: 'u1',
      ip: '127.0.0.1',
    });
    expect(mockProvider.deleteFile).toHaveBeenCalledWith('test-bucket', key);
    expect(deleted).toEqual({ ok: true, key });
  });

  it('rejects invalid keys for category photo operations', async () => {
    await expect(
      service.adminGetCategoryFile('products/og-123__1-file.png'),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.adminReplaceCategoryFile(
        'products/og-123__1-file.png',
        sampleFile,
      ),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.adminDeleteCategoryFile('products/og-123__1-file.png'),
    ).rejects.toThrow(BadRequestException);
  });
});
