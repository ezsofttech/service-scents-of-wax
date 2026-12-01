import { ApiPropertyOptional } from '@nestjs/swagger';
import { FeedbackCategory } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { QueryDto } from 'src/common/dto/query.dto';

export enum FeedbackSortBy {
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
  RATING = 'rating',
  CATEGORY = 'category',
}

export class FeedbackQueryDto extends QueryDto {
  @ApiPropertyOptional({
    description: 'Search by subject, message, name, or email',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter by feedback category',
    enum: FeedbackCategory,
  })
  @IsOptional()
  @IsEnum(FeedbackCategory)
  category?: FeedbackCategory;

  @ApiPropertyOptional({
    description: 'Filter by rating (1 to 5)',
    minimum: 1,
    maximum: 5,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @ApiPropertyOptional({
    description: 'Filter by submitter user ID (admin only)',
  })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional({
    description: 'Sort field',
    enum: FeedbackSortBy,
    default: FeedbackSortBy.CREATED_AT,
  })
  @IsOptional()
  @IsEnum(FeedbackSortBy)
  sortBy?: FeedbackSortBy = FeedbackSortBy.CREATED_AT;
}
