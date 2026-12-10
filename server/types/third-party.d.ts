/**
 * Deklarasi ambient untuk paket pihak ketiga yang tidak mengirim tipe sendiri.
 *
 * Hanya modul yang benar-benar tidak punya `@types` yang boleh masuk berkas ini.
 * Untuk Express, CORS, Multer, JWT, dan Compression gunakan paket `@types/*`
 * resmi — jangan menulis ulang bentuk API-nya di sini, karena tipe tiruan akan
 * menyimpang dari implementasi sebenarnya dan menyembunyikan kesalahan nyata.
 */

declare module 'midtrans-client' {
  type GatewayResult = Record<string, unknown>;

  export class CoreApi {
    constructor(options: {
      isProduction: boolean;
      serverKey: string;
      clientKey: string;
    });

    charge(parameters: Record<string, unknown>): Promise<GatewayResult>;
    transaction: {
      cancel(orderId: string): Promise<GatewayResult>;
      expire(orderId: string): Promise<GatewayResult>;
      status(orderId: string): Promise<GatewayResult>;
    };
  }

  const midtransClient: { CoreApi: typeof CoreApi };
  export default midtransClient;
}

/**
 * `pdf.worker.mjs` tidak punya berkas .d.ts berdampingan. Modul ini hanya
 * dipakai lewat `typeof import(...)` di `server/lib/pdfjsRuntime.ts` untuk
 * mendaftarkan handler ke `globalThis.pdfjsWorker`.
 */
declare module 'pdfjs-dist/legacy/build/pdf.worker.mjs' {
  export const WorkerMessageHandler: unknown;
}
