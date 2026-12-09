export const presets = ['today', 'yesterday', 'last7days', 'month'] as const;
export type Preset = typeof presets[number];
export interface DateRange { start: string; end: string }

export class InputError extends Error {}

export function validateDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) {
    throw new InputError('Enter dates as YYYY-MM-DD.');
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new InputError(`Invalid calendar date: ${value}.`);
  }
  return value;
}

export function dateRange(start: string, end: string): DateRange {
  validateDate(start);
  validateDate(end);
  if (start > end) throw new InputError('Start date must be on or before end date.');
  return { start, end };
}

// Database exports contain local wall-clock timestamps. Presets always use
// Shanghai dates, independently of the timezone of the Node.js process.
export function presetRange(preset: Preset, now = new Date()): DateRange {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find(p => p.type === type)!.value;
  const today = `${part('year')}-${part('month')}-${part('day')}`;
  const shift = (days: number) => {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  };
  if (preset === 'yesterday') return dateRange(shift(-1), shift(-1));
  if (preset === 'last7days') return dateRange(shift(-6), today);
  if (preset === 'month') return dateRange(`${today.slice(0, 7)}-01`, today);
  return dateRange(today, today);
}
