import { normalizeBook, normalizeEvent, normalizeTransaction, normalizeUser } from './normalizers';
import { absoluteApiUrl } from '@shared/apiUrl.ts';
import { API_CONFIG } from '../config/constants.ts';

export type AdminUser = {
  id: string | null;
  name: string;
  email: string;
  phone: string;
  role: 'admin' | 'user';
  loginMethod: string;
  isPro: boolean;
  activePlan: null;
  subscriptionPeriod: string | null;
  subscriptionExpiresAt: string | null;
  createdAt: string | null;
};

export type AdminBook = {
  id: string;
  title: string;
  pages: number;
  isLocked: boolean;
  coverUrl: string | null;
  contentUrl: string | null;
  contentName: string | null;
  contentType: string;
  contentExtension: string;
  hasContent: boolean;
  createdAt: string | null;
  author?: string;
  category?: string;
  totalPages?: number;
};

export type AdminEvent = {
  id: string;
  title: string;
  date: string;
  timeStart: string;
  timeEnd: string;
  time: string;
  location: string;
  category: string;
  description: string;
  organizer: string;
  badgeColor: string;
  createdAt: string | null;
};

export type AdminTransaction = {
  id: string;
  refNo: string;
  planName: string;
  amount: number;
  adminFee: number;
  totalPaid: number;
  paymentMethod: string;
  status: string;
  verifiedAt: string | null;
  createdAt: string | null;
  userName: string;
  userEmail: string;
};

type RawNormalizerInput = Parameters<typeof normalizeUser>[0];

export const normalizeAdminUser = (value: unknown): AdminUser =>
  normalizeUser(isRecord(value) ? (value as RawNormalizerInput) : {}) as AdminUser;

export const normalizeAdminBook = (value: unknown): AdminBook => {
  const book = normalizeBook(isRecord(value) ? (value as RawNormalizerInput) : {}) as AdminBook;
  /* Sampul datang sebagai path relatif ke API (server tak tahu host dirinya).
   * <img src> butuh URL penuh, jadi absolutkan di sini. */
  return {
    ...book,
    coverUrl: book.coverUrl ? absoluteApiUrl(book.coverUrl, API_CONFIG.baseUrl) : null,
  };
};

export const normalizeAdminEvent = (value: unknown): AdminEvent =>
  normalizeEvent(isRecord(value) ? (value as RawNormalizerInput) : {}) as AdminEvent;

export const normalizeAdminTransaction = (value: unknown): AdminTransaction =>
  normalizeTransaction(isRecord(value) ? (value as RawNormalizerInput) : {}) as AdminTransaction;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
