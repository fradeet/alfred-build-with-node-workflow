import type { ComponentUpdate, JSONActions } from 'alfred-ui-types/schema';
import { channels, type BillingReport } from './billing.ts';
import { formatCny, formatDecimal } from './money.ts';

export const controlIds = [
  'startDate', 'endDate', 'queryButton', 'todayButton', 'yesterdayButton', 'last7daysButton', 'monthButton',
] as const;

function controls(enabled: boolean): Record<string, ComponentUpdate> {
  return Object.fromEntries(controlIds.map(id => [id, { enabled }]));
}

function clearedAmounts(): Record<string, ComponentUpdate> {
  const ids: Record<string, ComponentUpdate> = {
    totalAmount: { text: '—', tooltip: '' },
    meCredits: { text: 'ME: 1 credit = ¥0.0099. Refund status does not change spending.' },
  };
  for (const channel of channels) {
    for (const field of ['consumed', 'refunded', 'net', 'records']) {
      ids[`${channel}_${field}`] = { text: '—', tooltip: '' };
    }
  }
  return ids;
}

export function loading(): JSONActions {
  return { update: { ids: {
    ...controls(false), ...clearedAmounts(),
    queryButton: { enabled: false, text: 'Querying…' },
    resultRange: { text: 'Loading selected date range…' },
    status: { text: 'Querying channel spending…', colour: 'secondaryLabelColor' },
  } } };
}

export function reportSucceeded(report: BillingReport): JSONActions {
  const ids: Record<string, ComponentUpdate> = {
    ...controls(true),
    queryButton: { enabled: true, text: 'Query' },
    startDate: { enabled: true, text: report.range.start },
    endDate: { enabled: true, text: report.range.end },
    resultRange: { text: `${report.range.start} → ${report.range.end} · CNY` },
    totalAmount: { text: formatCny(report.totalCny), tooltip: `CNY ${report.totalCny}` },
  };
  let records = 0n;
  for (const channel of report.channels) {
    records += BigInt(channel.records);
    ids[`${channel.channel}_records`] = { text: `${BigInt(channel.records).toLocaleString('en-US')} records` };
    for (const [field, value] of [
      ['consumed', channel.consumedCny], ['refunded', channel.refundedCny], ['net', channel.netCny],
    ] as const) {
      ids[`${channel.channel}_${field}`] = { text: formatCny(value), tooltip: `CNY ${value}` };
    }
    if (channel.channel === 'me') {
      ids.meCredits = {
        text: `ME: ${formatDecimal(channel.credits!)} credits × ¥0.0099 · ${channel.refundRecords} refund-status records; no cost adjustment.`,
      };
    }
  }
  ids.status = {
    text: records === 0n ? 'No billing records in this date range.' : `${records.toLocaleString('en-US')} billing records · Amounts rounded for display.`,
    colour: 'secondaryLabelColor',
  };
  return { update: { ids } };
}

export function reportFailed(message: string): JSONActions {
  return { update: { ids: {
    ...controls(true), ...clearedAmounts(),
    queryButton: { enabled: true, text: 'Query' },
    resultRange: { text: 'No current results' },
    status: { text: message, colour: 'systemRedColor' },
  } } };
}
