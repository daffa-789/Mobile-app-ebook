import sharp from 'sharp';

type ToWebpOptions = {
  width: number;
  quality: number;
  fallbackMime?: string;
};

export async function toWebp(
  buffer: Buffer,
  { width, quality, fallbackMime = 'application/octet-stream' }: ToWebpOptions,
) {
  try {
    const converted = await sharp(buffer)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
    return { buffer: converted, mime: 'image/webp', converted: true };
  } catch (error) {
    console.warn(
      `Konversi WebP gagal (lebar ${width}):`,
      error instanceof Error ? error.message : String(error),
    );
    return { buffer, mime: fallbackMime, converted: false };
  }
}

export const toDataUrl = (buffer: Buffer | null | undefined, mime: string): string | null =>
  buffer ? `data:${mime};base64,${buffer.toString('base64')}` : null;
