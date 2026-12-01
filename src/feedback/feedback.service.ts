import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { FeedbackCategory, Prisma, Role } from '@prisma/client';
import { AuditService } from 'src/audit/audit.service';
import { JwtUser } from 'src/auth/types/jwt-user.type';
import { fireAndForget } from 'src/common/utils/fireForgot.util';
import {
  buildDateFilter,
  buildSortOrder,
  paginatePrisma,
} from 'src/common/utils/pagination.util';
import { buildPrismaTextSearchFilter } from 'src/common/utils/search.util';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { FeedbackQueryDto } from './dto/feedback-query.dto';
import { UpdateFeedbackDto } from './dto/update-feedback.dto';
import {
  FeedbackItem,
  FeedbackListResult,
  FeedbackPaginationMeta,
} from './interfaces/feedback.interface';

const feedbackSelect = {
  id: true,
  userId: true,
  name: true,
  email: true,
  subject: true,
  message: true,
  rating: true,
  category: true,
  adminNote: true,
  reviewedById: true,
  reviewedAt: true,
  isDeleted: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      id: true,
      email: true,
      role: true,
    },
  },
  reviewedBy: {
    select: {
      id: true,
      email: true,
    },
  },
} satisfies Prisma.FeedbackSelect;

const ADMIN_ROLES: Role[] = [Role.SUPERADMIN, Role.ADMIN_STAFF];

@Injectable()
export class FeedbackService {
  private readonly sortableFields = [
    'createdAt',
    'updatedAt',
    'rating',
    'category',
  ] as const;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private isAdminRole(role?: Role): boolean {
    return !!role && ADMIN_ROLES.includes(role);
  }

  private toPaginationMeta(meta: {
    count: number;
    totalPages?: number;
    page?: number;
    limit?: number;
  }): FeedbackPaginationMeta {
    return {
      count: meta.count,
      total: meta.count,
      page: meta.page ?? 1,
      limit: meta.limit ?? 10,
      totalPages: meta.totalPages ?? 0,
    };
  }

  private async findFeedbackOrThrow(id: string): Promise<FeedbackItem> {
    const feedback = await this.prisma.feedback.findFirst({
      where: { id, isDeleted: false },
      select: feedbackSelect,
    });

    if (!feedback) {
      throw new NotFoundException('Feedback not found');
    }

    return feedback;
  }

  private async listWithFilter(
    baseWhere: Prisma.FeedbackWhereInput,
    query: FeedbackQueryDto,
    includeUserIdFilter = false,
  ): Promise<FeedbackListResult> {
    const searchFilter = buildPrismaTextSearchFilter(query.search, [
      'subject',
      'message',
      'name',
      'email',
    ]);
    const dateFilter = buildDateFilter(
      'createdAt',
      query.fromDate,
      query.lastDate,
    ) as Prisma.FeedbackWhereInput;

    const where: Prisma.FeedbackWhereInput = {
      isDeleted: false,
      ...baseWhere,
      ...(query.category ? { category: query.category } : {}),
      ...(query.rating !== undefined ? { rating: query.rating } : {}),
      ...(includeUserIdFilter && query.userId ? { userId: query.userId } : {}),
      ...(Object.keys(searchFilter).length > 0
        ? (searchFilter as Prisma.FeedbackWhereInput)
        : {}),
      ...dateFilter,
    };

    const orderBy = buildSortOrder(query.sortBy, query.order, [
      ...this.sortableFields,
    ]);

    const result = await paginatePrisma<FeedbackItem>({
      model: this.prisma.feedback,
      where: where as Record<string, unknown>,
      orderBy,
      page: query.page ?? 1,
      limit: query.limit ?? 10,
      select: feedbackSelect,
    });

    return {
      data: result.data,
      meta: this.toPaginationMeta(result.meta),
    };
  }

  async submit(
    user: JwtUser,
    dto: CreateFeedbackDto,
    ip?: string,
  ): Promise<FeedbackItem> {
    if (!user?.sub) {
      throw new UnauthorizedException('Only logged in users can send feedback');
    }

    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.sub },
      select: {
        id: true,
        email: true,
        isActive: true,
        deletedAt: true,
        customer: { select: { name: true } },
        adminProfile: { select: { name: true } },
        staffFranchise: { select: { name: true } },
        franchise: { select: { ownerFullName: true, name: true } },
      },
    });

    if (!dbUser || !dbUser.isActive || dbUser.deletedAt) {
      throw new UnauthorizedException('Active logged in user account required');
    }

    const resolvedName =
      dto.name?.trim() ||
      dbUser.customer?.name ||
      dbUser.adminProfile?.name ||
      dbUser.staffFranchise?.name ||
      dbUser.franchise?.ownerFullName ||
      dbUser.franchise?.name ||
      null;

    const resolvedEmail = dto.email?.trim() || dbUser.email;

    const feedback = await this.prisma.feedback.create({
      data: {
        userId: dbUser.id,
        name: resolvedName,
        email: resolvedEmail,
        subject: dto.subject.trim(),
        message: dto.message.trim(),
        rating: dto.rating ?? null,
        category: dto.category ?? FeedbackCategory.GENERAL,
      },
      select: feedbackSelect,
    });

    void fireAndForget(
      this.audit.log({
        userId: dbUser.id,
        action: 'FEEDBACK_SUBMITTED',
        resource: 'Feedback',
        resourceId: feedback.id,
        metadata: {
          category: feedback.category,
          rating: feedback.rating,
        },
        ip,
      }),
      'FeedbackService.submit',
    );

    return feedback;
  }

  async myFeedbacks(
    user: JwtUser,
    query: FeedbackQueryDto,
  ): Promise<FeedbackListResult> {
    if (!user?.sub) {
      throw new UnauthorizedException('Authentication required');
    }

    return this.listWithFilter({ userId: user.sub }, query, false);
  }

  async adminList(query: FeedbackQueryDto): Promise<FeedbackListResult> {
    return this.listWithFilter({}, query, true);
  }

  async findOne(id: string, user: JwtUser): Promise<FeedbackItem> {
    if (!user?.sub) {
      throw new UnauthorizedException('Authentication required');
    }

    const feedback = await this.findFeedbackOrThrow(id);

    if (feedback.userId !== user.sub && !this.isAdminRole(user.role)) {
      throw new ForbiddenException('You are not allowed to view this feedback');
    }

    return feedback;
  }

  async update(
    id: string,
    user: JwtUser,
    dto: UpdateFeedbackDto,
    ip?: string,
  ): Promise<FeedbackItem> {
    if (!this.isAdminRole(user?.role)) {
      throw new ForbiddenException('Only admins can update feedback');
    }

    if (dto.adminNote === undefined) {
      throw new BadRequestException('Provide adminNote to update');
    }

    const existing = await this.findFeedbackOrThrow(id);

    const updated = await this.prisma.feedback.update({
      where: { id: existing.id },
      data: {
        adminNote: dto.adminNote,
        reviewedById: user.sub,
        reviewedAt: new Date(),
      },
      select: feedbackSelect,
    });

    void fireAndForget(
      this.audit.log({
        userId: user.sub,
        action: 'FEEDBACK_UPDATED',
        resource: 'Feedback',
        resourceId: updated.id,
        metadata: {
          adminNote: updated.adminNote,
        },
        ip,
      }),
      'FeedbackService.update',
    );

    return updated;
  }

  async remove(id: string, user: JwtUser, ip?: string): Promise<FeedbackItem> {
    if (!user?.sub) {
      throw new UnauthorizedException('Authentication required');
    }

    const existing = await this.findFeedbackOrThrow(id);

    if (existing.userId !== user.sub && !this.isAdminRole(user.role)) {
      throw new ForbiddenException(
        'You are not allowed to delete this feedback',
      );
    }

    const deleted = await this.prisma.feedback.update({
      where: { id: existing.id },
      data: { isDeleted: true },
      select: feedbackSelect,
    });

    void fireAndForget(
      this.audit.log({
        userId: user.sub,
        action: 'FEEDBACK_DELETED',
        resource: 'Feedback',
        resourceId: deleted.id,
        ip,
      }),
      'FeedbackService.remove',
    );

    return deleted;
  }
}
