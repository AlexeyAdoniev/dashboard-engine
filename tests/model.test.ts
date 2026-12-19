import { describe, expect, it } from 'vitest';
import { createColumns, dashboardQueryKey, formatDate, formatNumber } from '../src';
import { memorySource, snapshot } from './fixtures';

describe('pure schema mapping and formatting', () => {
  it('preserves explicit column IDs, order, and literal field names', () => {
    const columns = snapshot.schema.columns;

    const mapped = createColumns(columns);

    expect(mapped.map(column => column.id)).toEqual(['customer', 'amount', 'rate', 'date', 'status']);
    expect(mapped[0]).toMatchObject({ header: 'Customer', meta: { dashboardColumn: columns[0] } });
    expect(columns[0]?.field).toBe('customer.name');
  });

  it('formats fractions, zero, currency, and locale', () => {
    const locale = 'en-US';

    const percent = formatNumber(0.25, { style: 'percent' }, locale);
    const zero = formatNumber(0, undefined, locale);
    const currency = formatNumber(450.5, { style: 'currency', currency: 'USD' }, locale);
    const decimal = formatNumber(1234.5, undefined, 'de-DE');

    expect(percent).toBe('25%');
    expect(zero).toBe('0');
    expect(currency).toBe('$450.50');
    expect(decimal).toBe('1.234,5');
  });

  it('keeps calendar dates fixed and defaults timestamps to UTC', () => {
    const calendarDate = '2026-10-12';

    const calendar = formatDate(calendarDate, { timeZone: 'America/Los_Angeles', format: 'datetime' }, 'en-US');
    const utc = formatDate('2026-10-12T01:00:00Z', undefined, 'en-US');
    const pacific = formatDate('2026-10-12T01:00:00Z', { timeZone: 'America/Los_Angeles' }, 'en-US');
    const datetime = formatDate('2026-10-12T01:00:00+02:00', { format: 'datetime' }, 'en-US');

    expect(calendar).toBe('Oct 12, 2026');
    expect(utc).toBe('Oct 12, 2026');
    expect(pacific).toBe('Oct 11, 2026');
    expect(datetime).toContain('Oct 11, 2026');
    expect(datetime).toContain('11:00');
  });

  it('separates source/tenant scope and dashboard identity in cache keys', () => {
    const first = memorySource(snapshot, 'tenant-one');
    const second = memorySource(snapshot, 'tenant-two');

    const firstKey = dashboardQueryKey(first, 'orders');
    const secondKey = dashboardQueryKey(second, 'orders');

    expect(firstKey).not.toEqual(secondKey);
    expect(firstKey).not.toEqual(dashboardQueryKey(first, 'customers'));
  });
});
