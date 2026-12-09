/**
 * Pemuat pdfjs tunggal untuk runtime Node/Vercel.
 *
 * pdfjs menyiapkan "fake worker" dengan `import(this.workerSrc)` yang alamatnya
 * dihitung saat runtime. Bundler Vercel tidak dapat melacaknya, sehingga
 * `pdf.worker.mjs` tidak ikut ke /var/task dan pemuatan PDF gagal dengan
 * "Setting up fake worker failed".
 *
 * Modul ini mengimpor worker dengan specifier literal (dapat dilacak bundler)
 * lalu mendaftarkannya di `globalThis.pdfjsWorker`. pdfjs akan memakai handler
 * itu dan tidak mencoba impor dinamis lagi.
 */

let cached = null;

export async function loadPdfjs() {
  if (cached) return cached;

  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');

  if (!globalThis.pdfjsWorker?.WorkerMessageHandler) {
    const worker = await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
    globalThis.pdfjsWorker = worker;
  }

  cached = pdfjs;
  return pdfjs;
}
