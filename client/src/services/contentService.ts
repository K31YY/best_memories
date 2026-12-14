import api from './api';
import type { CoupleSettings, DashboardData, Letter, Photo, PhotoListResult, SpecialDate, TimelineEvent } from '../types';

interface Envelope<T> {
  success: boolean;
  message?: string;
  data: T;
  meta?: Record<string, unknown>;
}

const unwrap = <T,>(payload: Envelope<T>): T => payload.data;

export interface PhotoQuery {
  q?: string;
  category?: string;
  favorite?: boolean;
  sort?: 'newest' | 'oldest' | 'title';
  page?: number;
  limit?: number;
}

export interface UploadLimits {
  maxFiles: number;
  maxFileSizeMb: number;
  /** Body-size budget per request, so hosted platforms do not reject the upload. */
  maxRequestBytes: number;
}

const FALLBACK_LIMITS: UploadLimits = { maxFiles: 10, maxFileSizeMb: 8, maxRequestBytes: 4 * 1024 * 1024 };

// Uploads are slower than normal calls (server resizes every image), so they get
// their own timeout instead of the global 30s.
const UPLOAD_TIMEOUT = 180000;

let cachedLimits: UploadLimits | null = null;

/** Reads the storage limits the API advertises so the UI can match them. */
export async function getUploadLimits(): Promise<UploadLimits> {
  if (cachedLimits) return cachedLimits;
  try {
    const { data } = await api.get<{
      data?: { storage?: { maxFiles?: number; maxFileSizeMb?: number; maxRequestBytes?: number } };
    }>('/health');
    const storage = data?.data?.storage;
    cachedLimits = {
      maxFiles: Math.max(1, Number(storage?.maxFiles) || FALLBACK_LIMITS.maxFiles),
      maxFileSizeMb: Math.max(1, Number(storage?.maxFileSizeMb) || FALLBACK_LIMITS.maxFileSizeMb),
      maxRequestBytes: Math.max(256 * 1024, Number(storage?.maxRequestBytes) || FALLBACK_LIMITS.maxRequestBytes),
    };
  } catch {
    cachedLimits = FALLBACK_LIMITS;
  }
  return cachedLimits;
}

export const photoService = {
  async list(query: PhotoQuery = {}): Promise<PhotoListResult> {
    const params: Record<string, string | number> = {};
    if (query.q) params.q = query.q;
    if (query.category) params.category = query.category;
    if (query.favorite !== undefined) params.favorite = String(query.favorite);
    if (query.sort) params.sort = query.sort;
    if (query.page) params.page = query.page;
    if (query.limit) params.limit = query.limit;

    const { data } = await api.get<Envelope<Photo[]>>('/photos', { params });
    return {
      items: data.data,
      meta: (data.meta as PhotoListResult['meta']) ?? {
        total: data.data.length,
        page: 1,
        limit: data.data.length,
        pages: 1,
        hasMore: false,
      },
    };
  },

  async get(id: string): Promise<Photo> {
    const { data } = await api.get<Envelope<Photo>>(`/photos/${id}`);
    return unwrap(data);
  },

  async create(form: FormData): Promise<Photo> {
    const { data } = await api.post<Envelope<Photo>>('/photos', form, { timeout: UPLOAD_TIMEOUT });
    return unwrap(data);
  },

  async update(id: string, form: FormData): Promise<Photo> {
    const { data } = await api.put<Envelope<Photo>>(`/photos/${id}`, form, { timeout: UPLOAD_TIMEOUT });
    return unwrap(data);
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/photos/${id}`);
  },
};

export const timelineService = {
  async list(sort: 'earliest' | 'latest' = 'earliest'): Promise<TimelineEvent[]> {
    const { data } = await api.get<Envelope<TimelineEvent[]>>('/timeline', { params: { sort } });
    return data.data;
  },

  async create(form: FormData): Promise<TimelineEvent> {
    const { data } = await api.post<Envelope<TimelineEvent>>('/timeline', form);
    return data.data;
  },

  async update(id: string, form: FormData): Promise<TimelineEvent> {
    const { data } = await api.put<Envelope<TimelineEvent>>(`/timeline/${id}`, form);
    return data.data;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/timeline/${id}`);
  },
};

export interface LetterInput {
  title: string;
  body: string;
  from?: string;
  to?: string;
  writtenAt?: string;
  isSealed?: boolean;
}

export const letterService = {
  async list(q?: string): Promise<Letter[]> {
    const { data } = await api.get<Envelope<Letter[]>>('/letters', { params: q ? { q } : undefined });
    return data.data;
  },

  async create(input: LetterInput): Promise<Letter> {
    const { data } = await api.post<Envelope<Letter>>('/letters', input);
    return data.data;
  },

  async update(id: string, input: Partial<LetterInput>): Promise<Letter> {
    const { data } = await api.put<Envelope<Letter>>(`/letters/${id}`, input);
    return data.data;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/letters/${id}`);
  },
};

export interface SpecialDateInput {
  title: string;
  date: string;
  type?: string;
  description?: string;
  emoji?: string;
  recurring?: boolean;
}

export const specialDateService = {
  async list(): Promise<SpecialDate[]> {
    const { data } = await api.get<Envelope<SpecialDate[]>>('/special-dates');
    return data.data;
  },

  async create(input: SpecialDateInput): Promise<SpecialDate> {
    const { data } = await api.post<Envelope<SpecialDate>>('/special-dates', input);
    return data.data;
  },

  async update(id: string, input: Partial<SpecialDateInput>): Promise<SpecialDate> {
    const { data } = await api.put<Envelope<SpecialDate>>(`/special-dates/${id}`, input);
    return data.data;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/special-dates/${id}`);
  },
};

export interface SettingsInput {
  yourName?: string;
  partnerName?: string;
  anniversaryDate?: string;
  tagline?: string;
  removeHeroImage?: boolean;
}

export const settingsService = {
  async get(): Promise<CoupleSettings> {
    const { data } = await api.get<Envelope<CoupleSettings>>('/settings');
    return data.data;
  },

  async update(input: SettingsInput, heroFile?: File | null, heroThumb?: File | null): Promise<CoupleSettings> {
    const form = new FormData();
    if (input.yourName !== undefined) form.append('yourName', input.yourName);
    if (input.partnerName !== undefined) form.append('partnerName', input.partnerName);
    if (input.anniversaryDate !== undefined) form.append('anniversaryDate', input.anniversaryDate);
    if (input.tagline !== undefined) form.append('tagline', input.tagline);
    if (input.removeHeroImage) form.append('removeHeroImage', 'true');
    if (heroFile) form.append('image', heroFile);
    if (heroFile && heroThumb) form.append('imageThumb', heroThumb);

    const { data } = await api.put<Envelope<CoupleSettings>>('/settings', form);
    return data.data;
  },
};

export const dashboardService = {
  async get(): Promise<DashboardData> {
    const { data } = await api.get<Envelope<DashboardData>>('/dashboard');
    return data.data;
  },
};
