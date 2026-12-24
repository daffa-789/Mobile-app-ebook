import { DEFAULT_PLAN } from '../../../shared/plans.ts';

export const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const PRO_PLAN_DURATION_DAYS = Number(DEFAULT_PLAN?.durationDays) || 30;

/**
 * Menghitung ringkasan masa langganan Pro untuk ditampilkan di sebelah judul Paket Bulanan.
 * - Belum Pro: menampilkan durasi paket standar (`Masa 30 hari`).
 * - Pro: membandingkan tanggal beli dan tanggal kedaluwarsa langganan (`X hari lagi`, misal `20 hari lagi`).
 */
type MembershipUser = {
  subscription_expires_at?: string | Date | null;
  subscriptionExpiresAt?: string | Date | null;
  subscription_created_at?: string | null;
  created_at?: string | null;
};

// Selisih tanggal kalender lokal (abaikan jam): masa aktif selalu ditambah
// kelipatan tepat 24 jam dari momen beli, jadi selisih tanggalnya persis
// durasi paket di hari pembelian — tidak meleset jadi 31 hanya karena jam
// perangkat bergeser beberapa jam. Math.round menoleransi hari lokal 23/25
// jam saat transisi DST.
const calendarDaysBetween = (laterMs: number, earlierMs: number) => {
  const startOfLocalDay = (ms: number) => {
    const d = new Date(ms);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  };
  return Math.round((startOfLocalDay(laterMs) - startOfLocalDay(earlierMs)) / MS_PER_DAY);
};

export function getProDurationSummary({
  isPro,
  user,
  now = Date.now(),
}: {
  isPro?: boolean;
  user?: MembershipUser | null;
  now?: number | Date;
} = {}) {
  if (!isPro) {
    return {
      badgeLabel: `Masa ${PRO_PLAN_DURATION_DAYS} hari`,
      durationDays: PRO_PLAN_DURATION_DAYS,
      remainingDays: null,
      expiresAtIso: null,
      isLifetime: false,
    };
  }

  const rawExpiresAt = user?.subscription_expires_at ?? user?.subscriptionExpiresAt ?? null;
  const hasExpiryValue =
    rawExpiresAt !== null && rawExpiresAt !== undefined && String(rawExpiresAt).trim() !== '';

  const nowMs = now instanceof Date ? now.getTime() : Number(now);

  let expiresAtMs = hasExpiryValue
    ? rawExpiresAt instanceof Date
      ? rawExpiresAt.getTime()
      : Date.parse(String(rawExpiresAt))
    : null;

  // Jika tanggal kedaluwarsa belum terisi langsung, hitung dari tanggal beli / pendaftaran (created_at) + durasi paket
  if (!Number.isFinite(expiresAtMs)) {
    const rawCreatedAt = user?.subscription_created_at ?? user?.created_at ?? null;
    const createdAtMs = rawCreatedAt ? Date.parse(String(rawCreatedAt)) : null;
    if (createdAtMs !== null && Number.isFinite(createdAtMs)) {
      expiresAtMs = createdAtMs + PRO_PLAN_DURATION_DAYS * MS_PER_DAY;
    }
  }

  // Pro tanpa tanggal kedaluwarsa adalah pemberian manual admin (permanen).
  // Setelah 30 hari sejak pendaftaran, jangan tampilkan hitung mundur "1 hari lagi".
  if (!hasExpiryValue && expiresAtMs !== null && expiresAtMs <= nowMs) {
    return {
      badgeLabel: 'Aktif permanen',
      durationDays: PRO_PLAN_DURATION_DAYS,
      remainingDays: null,
      expiresAtIso: null,
      isLifetime: true,
    };
  }

  let remainingDays = PRO_PLAN_DURATION_DAYS;
  let expiresAtIso = null;

  if (expiresAtMs !== null && Number.isFinite(expiresAtMs) && Number.isFinite(nowMs)) {
    expiresAtIso = new Date(expiresAtMs).toISOString();
    if (expiresAtMs > nowMs) {
      remainingDays = Math.max(1, calendarDaysBetween(expiresAtMs, nowMs));
    } else {
      remainingDays = 1;
    }
  }

  return {
    badgeLabel: `${remainingDays} hari lagi`,
    durationDays: PRO_PLAN_DURATION_DAYS,
    remainingDays,
    expiresAtIso,
    isLifetime: false,
  };
}
