/* Deteksi jenis berkas dari isinya, bukan dari yang diklaim klien (VULN-11).
 *
 * `file-type` membaca signature biner dari buffer, sehingga `mimetype` dan
 * ekstensi berasal dari isi berkas dan tidak bisa dipalsukan lewat header.
 */

import { fileTypeFromBuffer } from 'file-type';

/** Deteksi MIME gambar dari isi berkas lewat library, atau null bila bukan gambar. */
export const sniffImageMime = async (buffer: Buffer) => {
  if (!buffer?.length) return null;
  try {
    const detected = await fileTypeFromBuffer(buffer);
    if (!detected) return null;
    const mime = detected.mime.toLowerCase();
    if (!mime.startsWith('image/')) return null;
    return detected.mime;
  } catch {
    return null;
  }
};

/** Deteksi tipe konten (mime + ekstensi) dari isi berkas lewat library, atau null. */
const sniffContentType = async (buffer: Buffer) => {
  if (!buffer?.length) return null;
  try {
    const detected = await fileTypeFromBuffer(buffer);
    return detected ?? null;
  } catch {
    return null;
  }
};

/** Apakah isi berkas benar-benar cocok dengan ekstensi konten yang diizinkan. */
export const matchesContentExtension = async (buffer: Buffer, extension: string) => {
  if (!buffer?.length) return false;
  const ext = String(extension || '')
    .replace(/^\./, '')
    .toLowerCase();
  const sniffed = await sniffContentType(buffer);
  const sniffedExt = sniffed?.ext ?? '';

  switch (ext) {
    case 'pdf':
      return sniffedExt === 'pdf';
    case 'docx':
      /* DOCX berbasis ZIP — file-type melaporkan ekstensi masing-masing. */
      return sniffedExt === 'zip' || sniffedExt === ext;
    default:
      return false;
  }
};

/** Deteksi MIME gambar dari data URL, tanpa mempercayai label di dalam URL-nya. */
export const sniffDataUrlImage = async (dataUrl: string) => {
  const match = /^data:[^;]+;base64,(.+)$/.exec(String(dataUrl || ''));
  if (!match) return null;
  try {
    const buffer = Buffer.from(match[1], 'base64');
    return await sniffImageMime(buffer);
  } catch {
    return null;
  }
};
