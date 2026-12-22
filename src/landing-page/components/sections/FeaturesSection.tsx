import { BookOpen, FileText, Calendar, Zap, Check } from 'lucide-react';

export const FeaturesSection = () => {
  const features = [
    {
      icon: BookOpen,
      title: 'Koleksi Kitab & Buku Digital',
      badge: 'Terverifikasi Admin',
      description:
        'Akses katalog resmi naskah PDF dan DOCX dalam satu aplikasi Android, lengkap dengan penanda akses Gratis maupun Pro yang dikelola langsung melalui panel admin web.',
      points: [
        'Mendukung format naskah PDF dan DOCX resmi',
        'Katalog terkurasi dengan sampul & deskripsi jelas',
        'Kontrol akses Gratis dan Pro terintegrasi',
      ],
    },
    {
      icon: FileText,
      title: 'Pembaca PDF/DOCX & Pencarian Teks',
      badge: 'Optimal di Layar',
      description:
        'Pembaca dokumen native dengan gulir vertikal kontinu, perbesaran zoom fleksibel (1–5×), pencarian kata di dalam buku ber-sorotan kuning (#FDE047), serta proteksi anti-screenshot.',
      points: [
        'Render PDF native (PDFium) & teks DOCX kontinu',
        'Cari kata dalam buku & lompat langsung ke halaman',
        'Proteksi tangkapan layar (FLAG_SECURE) di Reader',
      ],
    },
    {
      icon: Calendar,
      title: 'Agenda & Kalender Mujahadah',
      badge: 'Jadwal Terpadu',
      description:
        'Kalender Masehi bulanan terintegrasi dengan jadwal resmi kegiatan Mujahadah, Kubro, dan Pengajian, lengkap dengan filter kategori serta tautan rute peta.',
      points: [
        'Tampilan kalender bulanan dengan penanda agenda',
        'Filter Semua, Kubro, Mujahadah, dan Pengajian',
        'Detail waktu, lokasi & tautan rute Maps',
      ],
    },
    {
      icon: Zap,
      title: 'Simpan Offline DOCX & Ringan',
      badge: 'Hemat Kuota',
      description:
        'Simpan naskah teks DOCX di penyimpanan aplikasi agar tetap dapat dibaca tanpa koneksi internet aktif. Dirancang ringan dan bebas iklan untuk Android 7 ke atas.',
      points: [
        'Simpan offline teks DOCX & atur ukuran huruf (A−/A+)',
        'Ringan untuk perangkat Android 7+ (API 24)',
        'Bebas iklan pengganggu saat beramaliyah',
      ],
    },
  ];

  return (
    <section id="fitur" className="py-20 lg:py-28 bg-cream-100/60 border-t border-cream-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold tracking-wider uppercase bg-brand-100 text-brand-800 border border-brand-200/80">
            Fitur Utama Aplikasi Mobile
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-ink-900 leading-tight">
            Dirancang Khusus untuk Kenyamanan Beribadah & Belajar
          </h2>
        </div>

        {/* Feature Cards Grid */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-2 gap-8">
          {features.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <div
                key={idx}
                className="bg-cream-50 border border-cream-200/90 rounded-3xl p-8 hover:border-brand-300 hover:shadow-xl hover:shadow-brand-900/5 transition duration-300 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-2xl bg-brand-700 text-cream-50 flex items-center justify-center shadow-md shadow-brand-900/10 group-hover:bg-brand-800 transition">
                      <Icon className="w-6 h-6 text-gold-300" />
                    </div>
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-cream-200/70 text-ink-700 border border-cream-300/60">
                      {feature.badge}
                    </span>
                  </div>

                  <h3 className="font-serif text-xl sm:text-2xl font-bold text-ink-900 mt-6 group-hover:text-brand-800 transition">
                    {feature.title}
                  </h3>

                  <p className="text-sm text-ink-600 mt-3 leading-relaxed">{feature.description}</p>
                </div>

                <div className="mt-6 pt-6 border-t border-cream-200/80 space-y-2.5">
                  {feature.points.map((pt, pIdx) => (
                    <div
                      key={pIdx}
                      className="flex items-center gap-2.5 text-xs text-ink-700 font-medium"
                    >
                      <div className="w-4 h-4 rounded-full bg-brand-100 flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5 text-brand-700 stroke-[3]" />
                      </div>
                      <span>{pt}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
