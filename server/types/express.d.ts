/**
 * Augmentasi tipe `Express.Request`.
 *
 * `requireAuth` menempelkan data pengguna ke objek request, tetapi Express tidak
 * punya kolom untuk itu. Pola yang dipakai di sini adalah module augmentation
 * resmi — bukan membuat antarmuka turunan `Request & { user: ... }` di tiap
 * berkas. Antarmuka turunan memutus assignability: handler bertipe
 * `AuthenticatedRequest` tidak bisa dipasang ke `app.get()`, sehingga muncul
 * error "not assignable to RequestHandler" yang sebenarnya tidak perlu.
 *
 * Properti ditandai opsional karena Express tidak tahu apakah `requireAuth`
 * sudah berjalan. Handler yang berada di belakang middleware itu wajib memeriksa
 * ulang (lihat `requireUser`) alih-alih memakai `!`.
 */
import type { PublicUser, UserRow } from './identity.ts';

declare global {
  namespace Express {
    interface Request {
      /** ID permintaan untuk korelasi log (dipasang `requestLog`). */
      id?: string;
      /** Baris mentah `users` hasil `requireAuth`. */
      authUser?: UserRow;
      /** Pengguna publik tersanitasi hasil `requireAuth`. */
      user?: PublicUser;
    }
  }
}

export {};
