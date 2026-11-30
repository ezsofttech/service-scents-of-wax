import { Test, TestingModule } from '@nestjs/testing';
import { UploadsController } from './uploads.controller';
import { UploadsService } from './uploads.service';

describe('UploadsController', () => {
  let controller: UploadsController;

  const mockUploadsService = {
    adminUploadCategoryFile: jest.fn(),
    adminListCategoryFiles: jest.fn(),
    adminGetCategoryFile: jest.fn(),
    adminReplaceCategoryFile: jest.fn(),
    adminDeleteCategoryFile: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UploadsController],
      providers: [{ provide: UploadsService, useValue: mockUploadsService }],
    }).compile();

    controller = module.get<UploadsController>(UploadsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates category photo upload endpoints to UploadsService', async () => {
    const file = { originalname: 'cat.png' } as Express.Multer.File;
    const user = { sub: 'u1' } as any;
    const key = 'categories/og-123__1-cat.png';

    await controller.uploadAdminCategoryFile(file, user, '127.0.0.1');
    expect(mockUploadsService.adminUploadCategoryFile).toHaveBeenCalledWith(
      file,
      { userId: 'u1', ip: '127.0.0.1' },
    );

    await controller.listAdminCategoryFiles();
    expect(mockUploadsService.adminListCategoryFiles).toHaveBeenCalled();

    await controller.getAdminCategoryFile(key);
    expect(mockUploadsService.adminGetCategoryFile).toHaveBeenCalledWith(key);

    await controller.replaceAdminCategoryFile(key, file, user, '127.0.0.1');
    expect(mockUploadsService.adminReplaceCategoryFile).toHaveBeenCalledWith(
      key,
      file,
      { userId: 'u1', ip: '127.0.0.1' },
    );

    await controller.deleteAdminCategoryFile(key, user, '127.0.0.1');
    expect(mockUploadsService.adminDeleteCategoryFile).toHaveBeenCalledWith(
      key,
      { userId: 'u1', ip: '127.0.0.1' },
    );
  });
});
