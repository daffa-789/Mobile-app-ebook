/* Naskah buku disimpan di Supabase Storage, bukan sebagai data URL di baris
 * database. Vercel menolak body function di atas 4,5 MB, sehingga berkas
 * dikirim peramban langsung ke penyimpanan lewat tanda unggah sekali-pakai
 * dan hanya URL-nya yang dicatat di kolom content_url.
 */

import { requireSupabaseServer } from '../db.ts';

export const CONTENT_BUCKET = 'buku';
export const CONTENT_PATH_PREFIX = 'naskah';
export const CONTENT_MAX_BYTES = 50 * 1024 * 1024;

const REF_PREFIX = `storage://${CONTENT_BUCKET}/`;
const READ_URL_TTL_SECONDS = 300;
const HEAD_PROBE_BYTES = 8192;

const bucket = () => requireSupabaseServer().storage.from(CONTENT_BUCKET);

export const contentRef = (path: string) => `${REF_PREFIX}${path}`;

const isContentRef = (value: unknown): value is string =>
  typeof value === 'string' && value.startsWith(REF_PREFIX);

const pathOfRef = (value: string) => value.slice(REF_PREFIX.length);

export const createUploadTicket = async (path: string) => {
  const { data, error } = await bucket().createSignedUploadUrl(path, { upsert: true });
  if (error) throw error;
  return data;
};

export const objectInfo = async (path: string) => {
  const { data, error } = await bucket().info(path);
  if (error) return null;
  return data;
};

/* Pemeriksaan magic byte cukup pada beberapa kilobyte pertama, jadi isi
 * berkas tidak pernah ditelan ke dalam memori function.
 */
export const headBytes = async (path: string): Promise<Buffer | null> => {
  const { data, error } = await bucket().createSignedUrl(path, READ_URL_TTL_SECONDS);
  if (error) return null;
  const response = await fetch(data.signedUrl, {
    headers: { range: `bytes=0-${HEAD_PROBE_BYTES - 1}` },
  });
  if (!response.ok) return null;
  return Buffer.from(await response.arrayBuffer());
};

/** URL baca sementara untuk referensi penyimpanan, atau nilai aslinya. */
export const resolveReadUrl = async (value: string): Promise<string> => {
  if (!isContentRef(value)) return value;
  const { data, error } = await bucket().createSignedUrl(pathOfRef(value), READ_URL_TTL_SECONDS);
  if (error) throw error;
  return data.signedUrl;
};

/** Isi mentah untuk konversi Word/TXT, dari data URL, penyimpanan, atau URL luar. */
export const readContentBuffer = async (value: string): Promise<Buffer> => {
  if (isContentRef(value)) {
    const { data, error } = await bucket().download(pathOfRef(value));
    if (error) throw error;
    if (!data) throw new Error('Berkas konten tidak ditemukan di penyimpanan.');
    return Buffer.from(await data.arrayBuffer());
  }
  const match = /^data:[^;]+;base64,(.+)$/.exec(String(value));
  if (match) return Buffer.from(match[1], 'base64');
  const response = await fetch(value);
  if (!response.ok) throw new Error('Gagal mengambil isi berkas');
  return Buffer.from(await response.arrayBuffer());
};

export const removeContent = async (value: string | null | undefined): Promise<void> => {
  if (!isContentRef(value)) return;
  await bucket().remove([pathOfRef(value)]);
};
