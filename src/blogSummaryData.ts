import blogArticleSummariesJson from '../data/blogArticleSummaries.json';
import type { BlogCategoryType } from './blogData';

export interface BlogArticleSummary {
  id: string;
  title: string;
  seoTitle?: string;
  slug: string;
  category: BlogCategoryType;
  categoryLabel: string;
  publishedAt: string;
  updatedAt?: string;
  readTime: string;
  summary: string;
  eyeCatch: string;
  author: {
    name: string;
    role: string;
    avatar: string;
  };
  tags: string[];
}

export const BLOG_ARTICLE_SUMMARIES: BlogArticleSummary[] =
  blogArticleSummariesJson as BlogArticleSummary[];
