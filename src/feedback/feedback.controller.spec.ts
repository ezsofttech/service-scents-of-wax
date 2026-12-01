import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { FeedbackCategory, Role } from '@prisma/client';
import { JwtUser } from 'src/auth/types/jwt-user.type';
import { IS_PUBLIC_KEY, ROLES_KEY } from 'src/common/constants';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { PrismaService } from 'src/prisma/prisma.service';
import { FeedbackController } from './feedback.controller';
import { FeedbackService } from './feedback.service';

describe('FeedbackController', () => {
  let controller: FeedbackController;
  let reflector: Reflector;

  const feedbackServiceMock = {
    submit: jest.fn(),
    myFeedbacks: jest.fn(),
    adminList: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  const loggedInUser: JwtUser = {
    sub: 'user-1',
    email: 'customer@example.com',
    role: Role.CUSTOMER,
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FeedbackController],
      providers: [
        { provide: FeedbackService, useValue: feedbackServiceMock },
        { provide: PrismaService, useValue: {} },
        Reflector,
        JwtAuthGuard,
        RolesGuard,
      ],
    }).compile();

    controller = module.get<FeedbackController>(FeedbackController);
    reflector = module.get<Reflector>(Reflector);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('does not mark feedback submission or controller as @Public()', () => {
    const controllerPublic = reflector.get<boolean>(
      IS_PUBLIC_KEY,
      FeedbackController,
    );
    const submitPublic = reflector.get<boolean>(
      IS_PUBLIC_KEY,
      FeedbackController.prototype.submit,
    );
    const myPublic = reflector.get<boolean>(
      IS_PUBLIC_KEY,
      FeedbackController.prototype.myFeedbacks,
    );

    expect(controllerPublic).toBeUndefined();
    expect(submitPublic).toBeUndefined();
    expect(myPublic).toBeUndefined();
  });

  it('restricts adminList and update to SUPERADMIN and ADMIN_STAFF', () => {
    const adminListRoles = reflector.get<Role[]>(
      ROLES_KEY,
      FeedbackController.prototype.adminList,
    );
    const updateRoles = reflector.get<Role[]>(
      ROLES_KEY,
      FeedbackController.prototype.update,
    );

    expect(adminListRoles).toEqual([Role.SUPERADMIN, Role.ADMIN_STAFF]);
    expect(updateRoles).toEqual([Role.SUPERADMIN, Role.ADMIN_STAFF]);
  });

  it('allows any authenticated user through RolesGuard when submitting feedback', () => {
    const rolesGuard = new RolesGuard(reflector);
    const context = {
      getHandler: () => FeedbackController.prototype.submit,
      getClass: () => FeedbackController,
      switchToHttp: () => ({
        getRequest: () => ({ user: loggedInUser }),
      }),
    } as unknown as ExecutionContext;

    expect(rolesGuard.canActivate(context)).toBe(true);
  });

  it('submits feedback via FeedbackService and returns success envelope payload', async () => {
    const created = {
      id: 'fb-1',
      userId: 'user-1',
      name: 'Jane',
      email: 'customer@example.com',
      subject: 'App feedback',
      message: 'Looks clean and fast',
      rating: 5,
      category: FeedbackCategory.GENERAL,
    };
    feedbackServiceMock.submit.mockResolvedValue(created);

    const response = await controller.submit(
      loggedInUser,
      {
        subject: 'App feedback',
        message: 'Looks clean and fast',
        rating: 5,
      },
      '127.0.0.1',
    );

    expect(feedbackServiceMock.submit).toHaveBeenCalledWith(
      loggedInUser,
      {
        subject: 'App feedback',
        message: 'Looks clean and fast',
        rating: 5,
      },
      '127.0.0.1',
    );
    expect(response).toEqual({
      data: created,
      message: 'Feedback submitted successfully',
    });
  });
});
