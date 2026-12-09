'use client';

import { useEffect } from 'react';

export function HashCleaner() {
  useEffect(() => {
    // Pastikan URL selalu bersih tanpa fragment # (misal #preview, #fitur, #panduan)
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  return null;
}
