import type { ReactNode } from 'react';
import type { ImageSourcePropType } from 'react-native';

export type ProviderProps = {
  children: ReactNode;
};

export type UserProfile = {
  id?: string | number;
  name?: string;
  fullName?: string;
  email?: string;
  phone?: string;
  role?: string;
  is_pro?: boolean | number | string;
  isPro?: boolean;
  subscription_expires_at?: string | Date | null;
  subscriptionExpiresAt?: string | Date | null;
  subscription_created_at?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
};

export type Book = {
  id: string;
  title: string;
  author: string;
  category: string;
  description: string;
  pages_count: number;
  is_locked: boolean;
  cover_url: string | null;
  cover_local?: ImageSourcePropType;
  file_type: string;
  content_name: string;
  sample_text: string;
  savedAt?: string;
  cachedContent?: string;
};

export type CalendarEvent = {
  id: string;
  title: string;
  event_date: string;
  dateDisplay: string;
  time_start: string;
  time_end: string;
  location: string;
  mapsUrl: string;
  category: string;
  description: string;
};

export type Subscription = {
  id: string;
  plan_name: string;
  planName?: string;
  amount: number;
  price?: string;
  status: string;
  created_at: string;
  expires_at: string;
  payment_method: string;
  formattedAmount: string;
  formattedDate: string;
  ref?: string;
};
