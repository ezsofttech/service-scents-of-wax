import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FeedbackCategory, Role } from '@prisma/client';
import { AuditService } from 'src/audit/audit.service';
import { JwtUser } from 'src/auth/types/jwt-user.type';
import { PrismaService } from 'src/prisma/prisma.service';
import { FeedbackService } from './feedback.service';

describe('FeedbackService', () => {
  let service: FeedbackService;

  const prismaMock = {
    user: {
      findUnique: jest.fn(),
    },
    feedback: {
      create: jest.fn(),
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };

  const auditMock = {
    log: jest.fn().mockResolvedValue(undefined),
  };

  const loggedInCustomer: JwtUser = {
    sub: 'user-1',
    email: 'customer@example.com',
    role: Role.CUSTOMER,
    customerId: 'cust-1',
  };

  const otherCustomer: JwtUser = {
    sub: 'user-2',
    email: 'other@example.com',
    role: Role.CUSTOMER,
    customerId: 'cust-2',
  };

  const adminUser: JwtUser = {
    sub: 'admin-1',
    email: 'admin@example.com',
    role: Role.SUPERADMIN,
  };

  const sampleFeedback = {
    id: 'fb-1',
    userId: 'user-1',
    name: 'Jane Doe',
    email: 'customer@example.com',
    subject: 'Great app',
    message: 'Easy checkout and fast delivery.',
    rating: 5,
    category: FeedbackCategory.GENERAL,
    adminNote: null,
    reviewedById: null,
    reviewedAt: null,
    isDeleted: false,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
    user: {
      id: 'user-1',
      email: 'customer@example.com',
      role: Role.CUSTOMER,
    },
    reviewedBy: null,
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FeedbackService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AuditService, useValue: auditMock },
      ],
    }).compile();

    service = module.get<FeedbackService>(FeedbackService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('submit', () => {
    it('submits feedback for a logged-in user and resolves fallback profile fields', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'customer@example.com',
        isActive: true,
        deletedAt: null,
        customer: { name: 'Jane Doe' },
        adminProfile: null,
        staffFranchise: null,
        franchise: null,
      });
      prismaMock.feedback.create.mockResolvedValue(sampleFeedback);

      const result = await service.submit(
        loggedInCustomer,
        {
          subject: '  Great app  ',
          message: '  Easy checkout and fast delivery.  ',
          rating: 5,
        },
        '127.0.0.1',
      );

      expect(prismaMock.feedback.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            userId: 'user-1',
            name: 'Jane Doe',
            email: 'customer@example.com',
            subject: 'Great app',
            message: 'Easy checkout and fast delivery.',
            rating: 5,
            category: FeedbackCategory.GENERAL,
          },
        }),
      );
      expect(auditMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-1',
          action: 'FEEDBACK_SUBMITTED',
          resource: 'Feedback',
          resourceId: 'fb-1',
        }),
      );
      expect(result).toEqual(sampleFeedback);
    });

    it('rejects unauthenticated callers without user.sub', async () => {
      await expect(
        service.submit(undefined as unknown as JwtUser, {
          subject: 'Hello',
          message: 'World message',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects inactive or deleted user accounts', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'customer@example.com',
        isActive: false,
        deletedAt: null,
      });

      await expect(
        service.submit(loggedInCustomer, {
          subject: 'Hello',
          message: 'World message',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('myFeedbacks', () => {
    it('returns paginated feedbacks scoped to the logged-in user', async () => {
      prismaMock.feedback.count.mockResolvedValue(1);
      prismaMock.feedback.findMany.mockResolvedValue([sampleFeedback]);

      const result = await service.myFeedbacks(loggedInCustomer, {
        page: 1,
        limit: 10,
      });

      expect(prismaMock.feedback.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'user-1',
            isDeleted: false,
          }),
        }),
      );
      expect(result.data).toEqual([sampleFeedback]);
      expect(result.meta.total).toBe(1);
    });
  });

  describe('findOne', () => {
    it('allows owner or admin to read feedback and forbids other users', async () => {
      prismaMock.feedback.findFirst.mockResolvedValue(sampleFeedback);

      await expect(service.findOne('fb-1', loggedInCustomer)).resolves.toEqual(
        sampleFeedback,
      );
      await expect(service.findOne('fb-1', adminUser)).resolves.toEqual(
        sampleFeedback,
      );
      await expect(service.findOne('fb-1', otherCustomer)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('throws NotFoundException when feedback does not exist', async () => {
      prismaMock.feedback.findFirst.mockResolvedValue(null);

      await expect(
        service.findOne('missing', loggedInCustomer),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('allows admin to update adminNote', async () => {
      const updated = {
        ...sampleFeedback,
        adminNote: 'Thanks for the feedback!',
        reviewedById: 'admin-1',
      };
      prismaMock.feedback.findFirst.mockResolvedValue(sampleFeedback);
      prismaMock.feedback.update.mockResolvedValue(updated);

      const result = await service.update(
        'fb-1',
        adminUser,
        {
          adminNote: 'Thanks for the feedback!',
        },
        '127.0.0.1',
      );

      expect(result.adminNote).toBe('Thanks for the feedback!');
      expect(auditMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'FEEDBACK_UPDATED',
          resourceId: 'fb-1',
        }),
      );
    });

    it('rejects non-admin users and empty update payloads', async () => {
      await expect(
        service.update('fb-1', loggedInCustomer, {
          adminNote: 'Not allowed',
        }),
      ).rejects.toThrow(ForbiddenException);

      await expect(service.update('fb-1', adminUser, {})).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('remove', () => {
    it('soft deletes feedback for owner and forbids unrelated users', async () => {
      prismaMock.feedback.findFirst.mockResolvedValue(sampleFeedback);
      prismaMock.feedback.update.mockResolvedValue({
        ...sampleFeedback,
        isDeleted: true,
      });

      const deleted = await service.remove('fb-1', loggedInCustomer);
      expect(deleted.isDeleted).toBe(true);

      await expect(service.remove('fb-1', otherCustomer)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });
});
