import {
  Body,
  Controller,
  Delete,
  Get,
  Ip,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { JwtUser } from 'src/auth/types/jwt-user.type';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { PermissionModule } from 'src/common/decorators/permission-module.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { ISuccessResponse } from 'src/common/interceptors/envelope.interface';
import { SuperAdminModuleEnum } from 'src/staff-management/enums/module-name.enum';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { FeedbackQueryDto } from './dto/feedback-query.dto';
import { UpdateFeedbackDto } from './dto/update-feedback.dto';
import { FeedbackService } from './feedback.service';
import {
  FeedbackItem,
  FeedbackPaginationMeta,
} from './interfaces/feedback.interface';

@ApiTags('Feedback')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('feedback')
export class FeedbackController {
  constructor(private readonly feedbackService: FeedbackService) {}

  @Post()
  @ApiOperation({
    summary: 'Submit feedback form (authenticated users only)',
    description:
      'Allows any logged-in user to submit feedback. Unauthenticated requests are rejected.',
  })
  @ApiBody({ type: CreateFeedbackDto })
  @ApiResponse({ status: 201, description: 'Feedback submitted successfully' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  async submit(
    @CurrentUser() user: JwtUser,
    @Body() dto: CreateFeedbackDto,
    @Ip() ip: string,
  ): Promise<ISuccessResponse<FeedbackItem>> {
    const feedback = await this.feedbackService.submit(user, dto, ip);

    return {
      data: feedback,
      message: 'Feedback submitted successfully',
    };
  }

  @Get('my')
  @ApiOperation({
    summary: 'List feedback submitted by the current logged-in user',
  })
  @ApiResponse({ status: 200, description: 'User feedback list retrieved' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  async myFeedbacks(
    @CurrentUser() user: JwtUser,
    @Query() query: FeedbackQueryDto,
  ): Promise<ISuccessResponse<FeedbackItem[], FeedbackPaginationMeta>> {
    const result = await this.feedbackService.myFeedbacks(user, query);

    return {
      data: result.data,
      meta: result.meta,
    };
  }

  @Get('admin')
  @Roles(Role.SUPERADMIN, Role.ADMIN_STAFF)
  @PermissionModule(SuperAdminModuleEnum.FEEDBACK)
  @ApiOperation({ summary: 'List all feedback submissions (admin only)' })
  @ApiResponse({ status: 200, description: 'All feedback retrieved' })
  async adminList(
    @Query() query: FeedbackQueryDto,
  ): Promise<ISuccessResponse<FeedbackItem[], FeedbackPaginationMeta>> {
    const result = await this.feedbackService.adminList(query);

    return {
      data: result.data,
      meta: result.meta,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get feedback details by ID (owner or admin)' })
  @ApiParam({ name: 'id', description: 'Feedback ID' })
  async findOne(
    @Param('id') id: string,
    @CurrentUser() user: JwtUser,
  ): Promise<ISuccessResponse<FeedbackItem>> {
    const feedback = await this.feedbackService.findOne(id, user);

    return {
      data: feedback,
    };
  }

  @Patch(':id')
  @Roles(Role.SUPERADMIN, Role.ADMIN_STAFF)
  @PermissionModule(SuperAdminModuleEnum.FEEDBACK)
  @ApiOperation({
    summary: 'Add or update admin note on feedback (admin only)',
  })
  @ApiParam({ name: 'id', description: 'Feedback ID' })
  @ApiBody({ type: UpdateFeedbackDto })
  async update(
    @Param('id') id: string,
    @CurrentUser() user: JwtUser,
    @Body() dto: UpdateFeedbackDto,
    @Ip() ip: string,
  ): Promise<ISuccessResponse<FeedbackItem>> {
    const feedback = await this.feedbackService.update(id, user, dto, ip);

    return {
      data: feedback,
      message: 'Feedback updated successfully',
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete feedback (owner or admin)' })
  @ApiParam({ name: 'id', description: 'Feedback ID' })
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: JwtUser,
    @Ip() ip: string,
  ): Promise<ISuccessResponse<FeedbackItem>> {
    const feedback = await this.feedbackService.remove(id, user, ip);

    return {
      data: feedback,
      message: 'Feedback deleted successfully',
    };
  }
}
