import { useState, useCallback, useEffect } from 'react';
import { apiJson, readableError } from '@lib/api';
import { takeWarmCatalogResponse } from '@lib/catalogWarmup';
import { normalizeAdminBook, normalizeAdminEvent } from '@lib/adminTypes';
import type { AdminBook, AdminEvent } from '@lib/adminTypes';

type CatalogBook = AdminBook;
type CatalogEvent = AdminEvent;

export const useCatalogSlice = () => {
  const [books, setBooks] = useState<CatalogBook[]>([]);
  const [events, setEvents] = useState<CatalogEvent[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [agendaError, setAgendaError] = useState<string | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [loadingAgenda, setLoadingAgenda] = useState(true);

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

  const refreshEvents = useCallback(async () => {
    try {
      setLoadingAgenda(true);
      const warm = takeWarmCatalogResponse('/api/events');
      const payload = await (warm ?? apiJson('/api/events', { cache: 'no-store' }));
      const nextEvents = ((payload as { events?: unknown[] }).events || []).map(
        normalizeAdminEvent,
      );
      setEvents(nextEvents);
      setAgendaError(null);
      return nextEvents;
    } catch (loadError) {
      setAgendaError(readableError(loadError));
      throw loadError;
    } finally {
      setLoadingAgenda(false);
    }
  }, []);

  useEffect(() => {
    refreshBooks().catch(() => {});
    refreshEvents().catch(() => {});
  }, [refreshBooks, refreshEvents]);

  return {
    books,
    loadingCatalog,
    catalogError,
    refreshBooks,
    events,
    loadingAgenda,
    agendaError,
    refreshEvents,
  };
};
