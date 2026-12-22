import type { DateOptions, NumberOptions } from '../../contracts';

export function formatNumber(value: number, options?: NumberOptions, locale: string = 'en-US'): string {
  return new Intl.NumberFormat(locale, options).format(value);
}

export function formatDate(value: string, options?: DateOptions, locale: string = 'en-US'): string {
  const isCalendarDate = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(isCalendarDate ? `${value}T00:00:00Z` : value);
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    ...(options?.format === 'datetime' && !isCalendarDate ? { timeStyle: 'short' } : {}),
    timeZone: isCalendarDate ? 'UTC' : (options?.timeZone ?? 'UTC'),
  }).format(date);
}
