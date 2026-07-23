import {
  format,
  isToday,
  isThisWeek,
  isThisMonth,
  isThisYear,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  eachMonthOfInterval,
  eachWeekOfInterval,
  isWithinInterval,
  parseISO,
} from 'date-fns';

export { format, isToday, isThisWeek, isThisMonth, isThisYear };

export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'MMM d, yyyy');
}

export function formatDateShort(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'MMM d');
}

export function formatDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'MMM d, yyyy h:mm a');
}

export function formatMonthYear(date: Date): string {
  return format(date, 'MMM yyyy');
}

export function getWeekRange(date: Date = new Date()): { start: Date; end: Date } {
  return { start: startOfWeek(date, { weekStartsOn: 1 }), end: endOfWeek(date, { weekStartsOn: 1 }) };
}

export function getMonthRange(date: Date = new Date()): { start: Date; end: Date } {
  return { start: startOfMonth(date), end: endOfMonth(date) };
}

export function getYearRange(date: Date = new Date()): { start: Date; end: Date } {
  return { start: startOfYear(date), end: endOfYear(date) };
}

export function getLast12Months(): Array<{ label: string; start: Date; end: Date }> {
  const now = new Date();
  const months = eachMonthOfInterval({
    start: startOfMonth(new Date(now.getFullYear() - 1, now.getMonth() + 1, 1)),
    end: endOfMonth(now),
  });
  return months.map((m) => ({
    label: format(m, 'MMM yy'),
    start: startOfMonth(m),
    end: endOfMonth(m),
  }));
}

export function getLast12Weeks(): Array<{ label: string; start: Date; end: Date }> {
  const now = new Date();
  const weeks: Array<{ label: string; start: Date; end: Date }> = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i * 7);
    const s = startOfWeek(d, { weekStartsOn: 1 });
    const e = endOfWeek(d, { weekStartsOn: 1 });
    weeks.push({ label: format(s, 'M/d'), start: s, end: e });
  }
  return weeks;
}

export function isInRange(date: Date, start: Date, end: Date): boolean {
  return isWithinInterval(date, { start, end });
}
