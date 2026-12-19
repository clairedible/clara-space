/** Deadlines are plain YYYY-MM-DD strings so no timezone can shift them. */

export function toKey(date: Date): string {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function fromKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function todayKey(): string {
  return toKey(new Date());
}

export const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** Same order as DAY_NAMES — index 0 is Monday. */
export const DAY_NAMES_LONG = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Monday of the week the given date belongs to. */
export function startOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - day);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

export function weekDays(anchor: Date): Date[] {
  const start = startOfWeek(anchor);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** "12 Aug" */
export function formatShort(key: string): string {
  const d = fromKey(key);
  return `${d.getDate()} ${MONTH_NAMES[d.getMonth()].slice(0, 3)}`;
}

/** "12 Aug 2026" */
export function formatLong(key: string): string {
  const d = fromKey(key);
  return `${d.getDate()} ${MONTH_NAMES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
}

export function daysUntil(key: string): number {
  const today = fromKey(todayKey()).getTime();
  const target = fromKey(key).getTime();
  return Math.round((target - today) / 86_400_000);
}

/** "Today", "Tomorrow", "3 days late", ... */
export function relativeLabel(key: string): string {
  const diff = daysUntil(key);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff < 0) return `${Math.abs(diff)} days late`;
  if (diff <= 7) return `in ${diff} days`;
  return formatShort(key);
}

export function isInWeek(key: string, anchor: Date): boolean {
  const start = startOfWeek(anchor);
  const end = addDays(start, 7);
  const t = fromKey(key).getTime();
  return t >= start.getTime() && t < end.getTime();
}

/** Grid of dates for a month view, padded to whole Monday→Sunday weeks. */
export function monthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const start = startOfWeek(first);
  const cells: Date[] = [];
  for (let i = 0; i < 42; i++) cells.push(addDays(start, i));
  // Trim a trailing all-next-month week when possible.
  while (cells.length > 35 && cells[35].getMonth() !== month) cells.length = 35;
  return cells;
}

export function weekRangeLabel(anchor: Date): string {
  const days = weekDays(anchor);
  const a = days[0];
  const b = days[6];
  const aMonth = MONTH_NAMES[a.getMonth()].slice(0, 3);
  const bMonth = MONTH_NAMES[b.getMonth()].slice(0, 3);
  if (a.getMonth() === b.getMonth()) {
    return `${a.getDate()} – ${b.getDate()} ${bMonth} ${b.getFullYear()}`;
  }
  return `${a.getDate()} ${aMonth} – ${b.getDate()} ${bMonth} ${b.getFullYear()}`;
}

/** "09:30" → "09:30", "14:00" → "14:00". Returns "" for all-day. */
export function formatTime(time: string | null | undefined): string {
  if (!time) return "";
  return time;
}

/** "09:00" + "10:30" → "09:00–10:30"; no end → "09:00". */
export function formatTimeRange(
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  if (!start) return "All day";
  return end ? `${start}–${end}` : start;
}

/** Sort key so all-day events come first within a day. */
export function timeSortKey(time: string | null | undefined): string {
  return time ?? "";
}

/** "August 2026" */
export function monthLabel(year: number, month: number): string {
  return `${MONTH_NAMES[month]} ${year}`;
}

export function isSameMonth(key: string, year: number, month: number): boolean {
  const d = fromKey(key);
  return d.getFullYear() === year && d.getMonth() === month;
}
