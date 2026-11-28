export type AppCategory =
  | 'All'
  | 'Productivity'
  | 'AI & Tools'
  | 'Media'
  | 'Finance'
  | 'Lifestyle'
  | 'Utilities';

export const APP_CATEGORIES: AppCategory[] = [
  'All',
  'Productivity',
  'AI & Tools',
  'Media',
  'Finance',
  'Lifestyle',
  'Utilities',
];

export type SortOption = 'popular' | 'rating' | 'newest';

export interface StoreApp {
  id: string;
  name: string;
  description: string;
  category: Exclude<AppCategory, 'All'>;
  version: string;
  size: string;
  logo: string;
  url: string;
  ratingAvg: number;
  ratingTotal: number;
  ratingVotes: number;
  myRating?: number;
  downloadCount: number;
  uploadedByMe?: boolean;
  updatedAt: string;
}

export interface GitHubSyncConfig {
  repo: string; // format: owner/repo
  branch: string;
  token: string;
  imgbbApiKey: string;
}

export const OWNER_PASSWORD_SHA256 =
  'a22e778570cebd7e8e39676a5b34dca3343ec7b506f5b7c2d7e3acd605a050d5';

export const STORAGE_KEYS = {
  APPS: 'nox_store_apps_v3',
  RATINGS: 'nox_store_user_ratings_v1',
  DOWNLOADS: 'nox_store_downloads_v1',
  GITHUB_CONFIG: 'nox_store_github_sync_v1',
} as const;
