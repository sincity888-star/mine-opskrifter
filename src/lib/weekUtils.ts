const DANISH_DAYS = [
  "Mandag",
  "Tirsdag",
  "Onsdag",
  "Torsdag",
  "Fredag",
  "Lørdag",
  "Søndag",
] as const;

const DANISH_DAYS_SHORT = ["Man", "Tir", "Ons", "Tor", "Fre", "Lør", "Søn"] as const;

const DANISH_MONTHS_SHORT = [
  "jan",
  "feb",
  "mar",
  "apr",
  "maj",
  "jun",
  "jul",
  "aug",
  "sep",
  "okt",
  "nov",
  "dec",
] as const;

export interface WeekDayInfo {
  dateKey: string;
  date: Date;
  dayName: string;
  shortDay: string;
  formattedDate: string;
  isToday: boolean;
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  return next;
}

export function getMondayOfWeek(date: Date): Date {
  const day = date.getDay(); // 0 = Sunday, 1 = Monday...
  const diff = day === 0 ? -6 : 1 - day;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + diff);
}

export function getIsoWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function formatDayShort(date: Date): string {
  return `${date.getDate()}. ${DANISH_MONTHS_SHORT[date.getMonth()]}`;
}

export function formatWeekRangeLabel(weekStartMonday: Date): string {
  const sunday = addDays(weekStartMonday, 6);
  const startMonth = DANISH_MONTHS_SHORT[weekStartMonday.getMonth()];
  const endMonth = DANISH_MONTHS_SHORT[sunday.getMonth()];

  if (weekStartMonday.getFullYear() !== sunday.getFullYear()) {
    return `${weekStartMonday.getDate()}. ${startMonth} ${weekStartMonday.getFullYear()} – ${sunday.getDate()}. ${endMonth} ${sunday.getFullYear()}`;
  }
  if (weekStartMonday.getMonth() === sunday.getMonth()) {
    return `${weekStartMonday.getDate()}. – ${sunday.getDate()}. ${endMonth} ${sunday.getFullYear()}`;
  }
  return `${weekStartMonday.getDate()}. ${startMonth} – ${sunday.getDate()}. ${endMonth} ${sunday.getFullYear()}`;
}

export function getWeekDays(weekStartMonday: Date): WeekDayInfo[] {
  const todayKey = toDateKey(new Date());
  return Array.from({ length: 7 }, (_, idx) => {
    const date = addDays(weekStartMonday, idx);
    const dateKey = toDateKey(date);
    return {
      dateKey,
      date,
      dayName: DANISH_DAYS[idx],
      shortDay: DANISH_DAYS_SHORT[idx],
      formattedDate: formatDayShort(date),
      isToday: dateKey === todayKey,
    };
  });
}

export const QUICK_CUSTOM_MEALS = [
  "Rester",
  "Rugbrød",
  "Spiser ude",
  "Takeaway",
] as const;
