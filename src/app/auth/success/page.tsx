'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { saveSession } from '@lib/api';

/**
 * Halaman penukar kode sekali pakai dari callback OAuth Google.
 *
 * Server mengembalikan `/auth/success?code=...` (kode berumur 60 detik).
 * Halaman ini menukarnya menjadi sesi lewat POST /api/auth/exchange, menyimpan
 * token di localStorage, lalu mengarahkan ke panel admin.
 */
export default function AuthSuccessPage() {
  const router = useRouter();
  const [message, setMessage] = useState('Menyelesaikan masuk…');

  useEffect(() => {
    let cancelled = false;

    const finish = async () => {
      const code = new URLSearchParams(window.location.search).get('code') || '';
      if (!code) {
        setMessage('Kode masuk tidak ditemukan. Silakan ulangi dari halaman masuk.');
        return;
      }
      try {
        const response = await fetch('/api/auth/exchange', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ code }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          token?: string;
          user?: Record<string, unknown>;
          message?: string;
        };
        if (!response.ok || !data?.token || !data?.user) {
          setMessage(data?.message || 'Sesi masuk tidak dapat ditukar. Silakan ulangi.');
          return;
        }
        saveSession({ token: data.token, user: data.user });
        if (!cancelled) router.replace('/admin');
      } catch {
        if (!cancelled) setMessage('Gagal menghubungi server. Silakan ulangi.');
      }
    };

    finish();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-cream-50 p-4 font-sans">
      <div className="w-full max-w-sm rounded-2xl border border-cream-200 bg-ui-card p-8 text-center">
        <h1 className="font-serif text-xl font-bold text-ink-900">Mobile-app-ebook</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-600">{message}</p>
      </div>
    </main>
  );
}
