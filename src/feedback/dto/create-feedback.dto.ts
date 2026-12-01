import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FeedbackCategory } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateFeedbackDto {
  @ApiProperty({
    description: 'Short subject or title of the feedback',
    example: 'Great delivery experience',
    minLength: 3,
    maxLength: 150,
  })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(150)
  subject!: string;

  @ApiProperty({
    description: 'Detailed feedback message',
    example: 'The order arrived on time and packaging was neat.',
    minLength: 5,
    maxLength: 2000,
  })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(2000)
  message!: string;

  @ApiPropertyOptional({
    description: 'Optional rating from 1 to 5',
    minimum: 1,
    maximum: 5,
    example: 5,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @ApiPropertyOptional({
    description: 'Feedback category',
    enum: FeedbackCategory,
    default: FeedbackCategory.GENERAL,
  })
  @IsOptional()
  @IsEnum(FeedbackCategory)
  category?: FeedbackCategory = FeedbackCategory.GENERAL;

  @ApiPropertyOptional({
    description: 'Sender name (defaults to authenticated user profile name)',
    example: 'Jane Doe',
    maxLength: 100,
  })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({
    description: 'Contact email (defaults to authenticated user email)',
    example: 'jane@example.com',
    maxLength: 150,
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsEmail()
  @MaxLength(150)
  email?: string;
}
