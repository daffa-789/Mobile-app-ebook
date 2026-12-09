// The TypeScript implementation uses import('mammoth') and loadPdfjs().
import * as implementation from './textExtract.ts';

export const EXTRACTABLE_EXTS = implementation.EXTRACTABLE_EXTS;
export const MAX_EXTRACT_BYTES = implementation.MAX_EXTRACT_BYTES;
export const MAX_PDF_PAGES = implementation.MAX_PDF_PAGES;
export const extOfBook = implementation.extOfBook;
export const isExtractableBook = implementation.isExtractableBook;
export const joinPdfTextItems = implementation.joinPdfTextItems;
export const extractPdfPages = implementation.extractPdfPages;
export const extractDocxPages = implementation.extractDocxPages;

export async function extractBookPages(...args) {
  return implementation.extractBookPages(...args);
}
