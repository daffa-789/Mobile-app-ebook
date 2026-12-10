import { HashCleaner } from '@/components/HashCleaner';
import Script from 'next/script';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata = {
  metadataBase: new URL('https://mobile-app-ebook.vercel.app'),
  title: 'Mobile-app-ebook — Aplikasi Android (Official APK Download)',
  description:
    'Mobile-app-ebook — Aplikasi Android Kitab Sholawat Wahidiyah (Official APK Download). Unduh resmi berkas APK v0.2.0 Alpha (Hermes, 32-bit & 64-bit), nikmati pembaca naskah Sholawat berharokat rapi, kalender agenda amaliyah, dan akses offline.',
  keywords: [
    'Mobile-app-ebook',
    'Wahidiyah',
    'Sholawat Wahidiyah',
    'APK Wahidiyah',
    'Download APK Wahidiyah',
    'Mujahadah',
    'Kalender Amaliyah',
  ],
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/icon-192.png' },
  openGraph: {
    title: 'Mobile-app-ebook — Aplikasi Android (Official APK Download)',
    description:
      'Unduh resmi aplikasi Mobile-app-ebook untuk Android. Naskah Sholawat Wahidiyah lengkap, panduan amaliyah, dan kalender kegiatan dalam satu genggaman.',
    images: ['/icon-512.png'],
    type: 'website',
  },
};

export const viewport = {
  themeColor: '#14523A',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className="scroll-smooth">
      <body className="bg-cream-50 text-ink-800 antialiased min-h-screen selection:bg-gold-300 selection:text-brand-900">
        {/* Wajib: browser yang pernah membuka situs era Vite masih menyimpan
            Service Worker + CacheStorage lama yang mengintersepsi semua request.
            Script ini (dulu dimuat index.html Vite) mencabut registrasi SW dan
            membersihkan cache sebelum hydration — tanpa itu pengunjung lama
            mendapat halaman rusak di /admin. */}
        <Script src="/sw-cleanup.js" strategy="beforeInteractive" />
        <HashCleaner />
        {children}
      </body>
    </html>
  );
}
