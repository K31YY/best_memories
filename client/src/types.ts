export const PHOTO_CATEGORIES = [
  'First Date',
  'Travel',
  'Birthday',
  'Anniversary',
  'Daily Memories',
  'Special Moments',
] as const;

export type PhotoCategory = (typeof PHOTO_CATEGORIES)[number];

export const TIMELINE_TYPES = [
  'Met',
  'First Date',
  'First Photo',
  'Trip',
  'Birthday',
  'Anniversary',
  'Milestone',
  'Just Because',
] as const;

export type TimelineType = (typeof TIMELINE_TYPES)[number];

export const SPECIAL_DATE_TYPES = ['anniversary', 'birthday', 'milestone', 'custom'] as const;
export type SpecialDateType = (typeof SPECIAL_DATE_TYPES)[number];

export type ImageProvider = 'local' | 'cloudinary' | 'r2' | 'kv';

export interface StoredImage {
  _id?: string;
  url: string;
  thumbUrl?: string;
  publicId: string;
  width?: number;
  height?: number;
  format?: string;
  bytes?: number;
  provider?: ImageProvider;
}

export interface Photo {
  _id: string;
  title: string;
  description: string;
  category: PhotoCategory;
  takenAt: string;
  location: string;
  images: StoredImage[];
  favorite: boolean;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TimelineEvent {
  _id: string;
  title: string;
  description: string;
  date: string;
  location: string;
  type: TimelineType;
  image?: StoredImage;
  createdAt: string;
  updatedAt: string;
}

export interface Letter {
  _id: string;
  title: string;
  body: string;
  from: string;
  to: string;
  writtenAt: string;
  isSealed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SpecialDate {
  _id: string;
  title: string;
  date: string;
  type: SpecialDateType;
  description: string;
  emoji: string;
  recurring: boolean;
  nextOccurrence?: string;
  daysRemaining?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CoupleSettings {
  _id?: string;
  yourName: string;
  partnerName: string;
  anniversaryDate: string;
  tagline: string;
  heroImage?: StoredImage;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: 'admin' | 'member';
  partnerName: string;
  lastLoginAt?: string;
  createdAt: string;
}

export interface PhotoListResult {
  items: Photo[];
  meta: { total: number; page: number; limit: number; pages: number; hasMore: boolean };
}

export interface DashboardData {
  counts: {
    photos: number;
    images: number;
    favoritePhotos: number;
    timelineEvents: number;
    letters: number;
    specialDates: number;
    storageBytes: number;
  };
  recentPhotos: Photo[];
  recentLetters: Letter[];
  latestEvents: TimelineEvent[];
  upcomingDates: SpecialDate[];
  storage: {
    mode: ImageProvider;
    cloudinaryConfigured: boolean;
    maxFileSizeMb: number;
    maxFiles: number;
    allowedFormats: string[];
  };
}

export interface SessionPayload {
  authenticated: boolean;
  user?: User;
  settings?: CoupleSettings;
}
