import { FeedbackCategory, Role } from '@prisma/client';

export interface FeedbackUserSummary {
  id: string;
  email: string;
  role: Role;
}

export interface FeedbackReviewerSummary {
  id: string;
  email: string;
}

export interface FeedbackItem {
  id: string;
  userId: string;
  name: string | null;
  email: string | null;
  subject: string;
  message: string;
  rating: number | null;
  category: FeedbackCategory;
  adminNote: string | null;
  reviewedById: string | null;
  reviewedAt: Date | null;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
  user?: FeedbackUserSummary;
  reviewedBy?: FeedbackReviewerSummary | null;
}

export interface FeedbackPaginationMeta {
  count: number;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface FeedbackListResult {
  data: FeedbackItem[];
  meta: FeedbackPaginationMeta;
}
