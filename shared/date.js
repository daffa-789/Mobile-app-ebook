import dayjs from 'dayjs';
import 'dayjs/locale/id';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.locale('id');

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

export function formatYMD(year, monthIndex, day) {
  const y = String(year);
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayStr() {
  return dayjs().tz('Asia/Jakarta').format('YYYY-MM-DD');
}

export function formatWIB(isoString, options = 'DD MMMM YYYY, HH:mm [WIB]') {
  if (!isoString) return '-';

  /* Dua API pemanggil harus dilayani sekaligus: string format dayjs langsung
   * (pemanggil lama), atau objek opsi { withTime, withSeconds } (admin dashboard).
   * Objek tidak boleh diteruskan ke dayjs .format() — dia crash dengan
   * "replace is not a function" karena mencoba .replace pada objek. */
  let pattern = 'DD MMMM YYYY, HH:mm [WIB]';
  if (options && typeof options === 'object') {
    const { withTime = true, withSeconds = false } = options;
    pattern =
      withTime && withSeconds
        ? 'DD MMMM YYYY, HH:mm:ss [WIB]'
        : withTime
          ? 'DD MMMM YYYY, HH:mm [WIB]'
          : 'DD MMMM YYYY';
  } else if (typeof options === 'string' && options) {
    pattern = options;
  }

  const parsed = dayjs(isoString);
  if (!parsed.isValid()) return '-';
  return parsed.tz('Asia/Jakarta').format(pattern);
}

export function dateLabel(ymd) {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  return `${d} ${MONTH_NAMES[m - 1]} ${y}`;
}

export function fullDateLabel(ymd) {
  if (!ymd) return '';
  const parsed = dayjs.tz(ymd, 'Asia/Jakarta');
  if (!parsed.isValid()) return ymd;
  const dayNameFull = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][
    parsed.day()
  ];
  const [y, m, d] = ymd.split('-').map(Number);
  return `${dayNameFull}, ${d} ${MONTH_NAMES[m - 1]} ${y}`;
}

/* Grid kalender untuk EventCalendarPanel admin. Bentuk return adalah OBJEK
 * { leadingBlanks, days } — setiap hari berisi { ymd, day, isToday } karena
 * panel memakai `item.ymd` untuk kunci/pemilihan dan `item.isToday` untuk
 * sorotan. Versi lama mengembalikan array datar berisi `dateStr`, yang membuat
 * tab Agenda & Kegiatan crash (reading 'map' of undefined). */
export function getCalendarMonthGrid(year, monthIndex) {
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
