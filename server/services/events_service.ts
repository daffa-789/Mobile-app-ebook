/**
 * Service Layer — Agenda Kegiatan.
 *
 * Menyimpan aturan bisnis agenda: normalisasi kolom dan pengiriman
 * notifikasi push. Route hanya menerjemahkan hasilnya menjadi respons HTTP.
 */

import { requireSupabaseServer } from '../db.ts';
import { generateId } from '../auth.ts';
import { createServiceError } from '../lib/errors.ts';
import { clippedText, parseBooleanFlag, toDateYmd } from '../lib/validate.ts';
import { logger } from '../logger.ts';
import { sendEventAnnouncementNow, sendEventReminderNow } from '../lib/eventReminder.ts';

const DEFAULT_TIME_START = '19:30';
const DEFAULT_TIME_END = '21:00';
const DEFAULT_CATEGORY = 'Mujahadah';
const DEFAULT_ORGANIZER = 'DPP PSW';

const isValidTime = (value: unknown) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ''));

type EventInput = {
  title?: unknown;
  event_date?: unknown;
  time_start?: unknown;
  time_end?: unknown;
  location?: unknown;
  category?: unknown;
  description?: unknown;
  organizer?: unknown;
  broadcast_notification?: unknown;
};

const toEventRow = (body: EventInput = {}) => {
  const timeStart = isValidTime(body.time_start) ? String(body.time_start) : DEFAULT_TIME_START;
  const timeEnd = isValidTime(body.time_end) ? String(body.time_end) : DEFAULT_TIME_END;
  return {
    title: clippedText(body.title, 200).trim(),
    event_date: toDateYmd(body.event_date),
    time_start: timeStart,
    time_end: timeEnd,
    location: clippedText(body.location, 200).trim(),
    category: clippedText(body.category, 50).trim() || DEFAULT_CATEGORY,
    description: clippedText(body.description, 1000),
    organizer: clippedText(body.organizer, 150).trim() || DEFAULT_ORGANIZER,
  };
};

type EventRowInput = ReturnType<typeof toEventRow>;
const requireEventFields: (
  row: EventRowInput,
) => asserts row is EventRowInput & { event_date: string } = (row) => {
  if (!row.title || !row.event_date || !row.location) {
    throw createServiceError('Judul, tanggal, dan lokasi wajib diisi', { statusCode: 400 });
  }
};

/* Pengingat H-1 dikirim segera setelah agenda disimpan, tetapi TIDAK boleh
   menggagalkan permintaan admin bila push service sedang bermasalah.
   Kalau jarak H-1 belum tiba (agenda masih jauh), fungsi ini tidak
   mengirim apa pun — penyapu berkala di server.js yang menyusul nanti. */
const trySendReminder = async (eventId: string) => {
  try {
    const result = await sendEventReminderNow(eventId);
    if (result.sent > 0) {
      logger.ok('PUSH', 'Pengingat H-1 langsung terkirim saat agenda disimpan', {
        agenda: eventId,
        perangkat: result.sent,
      });
    }
    return result;
  } catch (error) {
    logger.warn('PUSH', 'Pengingat H-1 gagal dikirim (agenda tetap tersimpan)', {
      agenda: eventId,
      pesan: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
};

/**
 * Ambil daftar seluruh agenda kegiatan terurut berdasarkan tanggal terdekat.
 * @returns {Promise<Array>} Daftar baris agenda
 */
export async function listEvents() {
  const { data, error } = await requireSupabaseServer()
    .from('events')
    .select('*')
    .order('event_date', { ascending: true });
  if (error) throw error;
  return data || [];
}

/**
 * Tambah agenda kegiatan baru dan kirim pengumuman Web Push jika diminta.
 * @param {Object} body - Data masukan agenda
 * @returns {Promise<{ eventId: string, announcementSent: number, reminderSent: number }>}
 */
export async function createEvent(body: EventInput = {}) {
  const row = toEventRow(body);
  requireEventFields(row);
  const id = generateId('evt');

  const { error } = await requireSupabaseServer()
    .from('events')
    .insert({ id, ...row });
  if (error) throw error;

  const broadcastNotification =
    body.broadcast_notification === undefined || parseBooleanFlag(body.broadcast_notification);
  let announcementSent = 0;
  if (broadcastNotification) {
    try {
      const annResult = await sendEventAnnouncementNow(id);
      announcementSent = annResult?.sent || 0;
    } catch (annError) {
      logger.warn('PUSH', 'Gagal menyiarkan pengumuman agenda baru', {
        agenda: id,
        pesan: annError instanceof Error ? annError.message : String(annError),
      });
    }
  }

  const reminder = await trySendReminder(id);

  return { eventId: id, announcementSent, reminderSent: reminder?.sent || 0 };
}

/**
 * Perbarui data agenda kegiatan.
 * @param {{ id: string, body: Object }} params - ID agenda dan isi perubahan
 * @returns {Promise<{ reminderSent: number }>}
 */
export async function updateEvent({ id, body = {} }: { id: string; body?: EventInput }) {
  const row = toEventRow(body);
  requireEventFields(row);

  const { data, error } = await requireSupabaseServer()
    .from('events')
    .update(row)
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!data?.length) throw createServiceError('Agenda tidak ditemukan', { statusCode: 404 });

  /* Tanggal bisa berubah menjadi "besok", jadi pengingat dicek ulang.
     `sendEventReminderNow` menolak mengirim dua kali lewat `reminder_sent_at`. */
  const reminder = await trySendReminder(id);

  return { reminderSent: reminder?.sent || 0 };
}

/**
 * Hapus agenda kegiatan berdasarkan ID.
 * @param {string} id - ID agenda
 */
export async function deleteEvent(id: string) {
  const { data, error } = await requireSupabaseServer()
    .from('events')
    .delete()
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!data?.length) throw createServiceError('Agenda tidak ditemukan', { statusCode: 404 });
}

/**
 * Pemicu manual pengiriman siaran/pengingat agenda tertentu lewat Web Push.
 * @param {{ id: string, type: string }} params - ID agenda dan tipe pengingat ('auto' | 'announcement' | 'reminder')
 * @returns {Promise<{ sent: number, failed?: number, skipped?: boolean, reason?: string, pruned?: number }>}
 */
export async function sendEventReminderManually({ id, type }: { id: string; type: string }) {
  const { data: event, error } = await requireSupabaseServer()
    .from('events')
    .select('id, title, event_date')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!event) throw createServiceError('Agenda tidak ditemukan', { statusCode: 404 });

  return sendEventReminderNow(id, { force: true, type });
}
