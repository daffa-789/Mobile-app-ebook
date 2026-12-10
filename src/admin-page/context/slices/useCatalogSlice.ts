import { useState, useCallback, useEffect } from 'react';
import { apiJson, readableError } from '@lib/api';
import { takeWarmCatalogResponse } from '@lib/catalogWarmup';
import { normalizeAdminBook } from '@lib/adminTypes';
import type { AdminBook } from '@lib/adminTypes';

type CatalogBook = AdminBook;

export const useCatalogSlice = () => {
  const [books, setBooks] = useState<CatalogBook[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const refreshBooks = useCallback(async () => {
    try {
      setLoadingCatalog(true);
      const warm = takeWarmCatalogResponse('/api/books');
      const payload = await (warm ?? apiJson('/api/books', { cache: 'no-store' }));
      const nextBooks = ((payload as { books?: unknown[] }).books || []).map(normalizeAdminBook);
      setBooks(nextBooks);
      setCatalogError(null);
      return nextBooks;
    } catch (loadError) {
      setCatalogError(readableError(loadError));
      throw loadError;
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    refreshBooks().catch(() => {});
  }, [refreshBooks]);

  return {
    books,
    loadingCatalog,
    catalogError,
    refreshBooks,
  };
};
