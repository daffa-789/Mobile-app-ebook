/* Utilitas tanggal WIB (Asia/Jakarta) yang dipakai server, admin web, dan skrip.
 *
 * Tidak memakai dayjs lagi: Node 26 sudah punya Temporal, tetapi modul ini juga
 * masuk bundle klien Next.js di mana dukungan Temporal belum universal.
 * Intl.DateTimeFormat dengan timeZone eksplisit tersedia di Node 26 dan semua
 * browser modern, sehingga output tetap identik tanpa polyfill tambahan. */

const WIB_TIME_ZONE = 'Asia/Jakarta';

export const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const FULL_DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const PARTS_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: WIB_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const YMD_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: WIB_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const wibParts = (date: Date): Record<string, string> =>
  Object.fromEntries(PARTS_FORMATTER.formatToParts(date).map(({ type, value }) => [type, value]));

export function formatYMD(year: number, monthIndex: number, day: number) {
  const y = String(year);
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayStr() {
  return YMD_FORMATTER.format(new Date());
}

/* Dua bentuk argumen tetap didukung: pola dayjs lama (string) atau objek opsi
 * { withTime, withSeconds } yang dipakai panel admin. Keduanya menghasilkan
 * format yang sama persis seperti implementasi dayjs sebelumnya. */
/**
 * @param {string | Date} isoString
 * @param {string | { withTime?: boolean, withSeconds?: boolean }} options
 */
export function formatWIB(
  isoString: string | Date,
  options: string | { withTime?: boolean; withSeconds?: boolean } = 'DD MMMM YYYY, HH:mm [WIB]',
) {
  if (!isoString) return '-';

  const date = isoString instanceof Date ? isoString : new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';

  let withTime = true;
  let withSeconds = false;
  if (options && typeof options === 'object') {
    withTime = options.withTime !== false;
    withSeconds = Boolean(options.withSeconds);
  } else if (typeof options === 'string' && options) {
    withSeconds = options.includes('HH:mm:ss');
    withTime = options.includes('HH:mm');
  }

  const { day, month, year, hour, minute, second } = wibParts(date);
  const base = `${day} ${MONTH_NAMES[Number(month) - 1]} ${year}`;
  if (!withTime) return base;
  return `${base}, ${hour}:${minute}${withSeconds ? `:${second}` : ''} WIB`;
}

export function dateLabel(ymd: string | null | undefined) {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  return `${d} ${MONTH_NAMES[m - 1]} ${y}`;
}

export function fullDateLabel(ymd: string | null | undefined) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
  if (!match) return ymd || '';
  const [, y, m, d] = match;
  const monthIndex = Number(m) - 1;
  if (!MONTH_NAMES[monthIndex]) return ymd;
  const weekday = new Date(Date.UTC(Number(y), monthIndex, Number(d))).getUTCDay();
  return `${FULL_DAY_NAMES[weekday]}, ${Number(d)} ${MONTH_NAMES[monthIndex]} ${y}`;
}

/* Grid kalender untuk EventCalendarPanel admin. Bentuk return adalah OBJEK
 * { leadingBlanks, days } — setiap hari berisi { ymd, day, isToday } karena
 * panel memakai `item.ymd` untuk kunci/pemilihan dan `item.isToday` untuk
 * sorotan. Versi lama mengembalikan array datar berisi `dateStr`, yang membuat
 * tab Agenda & Kegiatan crash (reading 'map' of undefined). */
export function getCalendarMonthGrid(year: number, monthIndex: number) {
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const prevMonthDays = new Date(year, monthIndex, 0).getDate();
  const today = getTodayStr();

  const leadingBlanks = [];

  for (let i = firstDay - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    const m = monthIndex === 0 ? 11 : monthIndex - 1;
    const y = monthIndex === 0 ? year - 1 : year;
    leadingBlanks.push({ ymd: formatYMD(y, m, d), day: d, isCurrentMonth: false });
  }

  const days = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const ymd = formatYMD(year, monthIndex, d);
    days.push({ ymd, day: d, isToday: ymd === today, isCurrentMonth: true });
  }

  const remaining = 42 - (leadingBlanks.length + days.length);
  for (let d = 1; d <= remaining; d++) {
    const m = monthIndex === 11 ? 0 : monthIndex + 1;
    const y = monthIndex === 11 ? year + 1 : year;
    const ymd = formatYMD(y, m, d);
    days.push({ ymd, day: d, isToday: ymd === today, isCurrentMonth: false });
  }

  return { leadingBlanks, days };
}
