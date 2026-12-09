import type { ComponentUpdate, JSONActions } from 'alfred-ui-types/schema';
import { type BillingReport } from './billing.ts';
import { formatCny, formatDecimal } from './money.ts';
import type { ImportResult } from './import.ts';
import { channelKey, channelName } from './mappings.ts';

export const controlIds = [
  'startDate', 'endDate', 'queryButton', 'todayButton', 'yesterdayButton', 'last7daysButton', 'monthButton',
  'importChannel', 'importButton', 'mappingChannel', 'mapMyuButton', 'mapMeButton', 'unmapButton',
] as const;

function controls(enabled: boolean): Record<string, ComponentUpdate> {
  return {
    ...Object.fromEntries(controlIds.map(id => [id, { enabled }])),
    importButton: { enabled, text: 'Import CSV…' },
    queryButton: { enabled, text: 'Query' },
  };
}

function clearedAmounts(): Record<string, ComponentUpdate> {
  const ids: Record<string, ComponentUpdate> = {
    totalAmount: { text: '—', tooltip: '' }, costAmount: { text: '—', tooltip: '' },
    profitAmount: { text: '—', tooltip: '' }, mappedProfit: { text: 'Mapped gross profit: —' },
    meCredits: { text: 'ME: 1 credit = ¥0.0099. Refund status does not change cost.' },
  };
  for (const channel of ['myu', 'me', 'unmapped']) {
    for (const field of ['revenue', 'cost', 'profit', 'records']) ids[`${channel}_${field}`] = { text: '—', tooltip: '' };
  }
  return ids;
}

export function loading(): JSONActions {
  return { update: { ids: {
    ...controls(false), ...clearedAmounts(), queryButton: { enabled: false, text: 'Querying…' },
    resultRange: { text: 'Loading selected date range…' },
    status: { text: 'Querying revenue and upstream costs…', colour: 'secondaryLabelColor' },
  } } };
}

export function reportSucceeded(report: BillingReport, selectedChannel?: string) {
  const money = (value: string): ComponentUpdate => ({ text: formatCny(value), tooltip: `CNY ${value}` });
  const ids: Record<string, ComponentUpdate> = {
    ...controls(true),
    startDate: { enabled: true, text: report.range.start }, endDate: { enabled: true, text: report.range.end },
    resultRange: { text: `${report.range.start} → ${report.range.end} · CNY · Asia/Shanghai` },
    totalAmount: money(report.revenueCny), costAmount: money(report.costCny),
    profitAmount: report.profitCny === null ? { text: 'Pending mapping', tooltip: 'Map every JT channel in this date range to calculate overall gross profit.' } : money(report.profitCny),
    mappedProfit: { text: `Mapped gross profit: ${formatCny(report.mappedProfitCny)}${report.profitCny === null ? ' · Partial revenue; all imported upstream costs included.' : ''}` },
    mappingChannel: {
      enabled: true,
      items: [{ text: 'Select a JT channel…', value: '__select__' }, ...report.jtChannels.map(row => ({
        text: `${channelName(row.name)} → ${row.upstream?.toUpperCase() ?? 'Unmapped'} · ${row.records} records`, value: channelKey(row.name),
      }))],
      selected: selectedChannel ?? '__select__',
    },
  };
  for (const upstream of report.upstreams) {
    ids[`${upstream.upstream}_records`] = {
      text: `${upstream.jtChannels.length} JT channels · ${upstream.revenueRecords} revenue / ${upstream.costRecords} cost records`,
      tooltip: upstream.jtChannels.map(channelName).join('\n'),
    };
    ids[`${upstream.upstream}_revenue`] = money(upstream.revenueCny);
    ids[`${upstream.upstream}_cost`] = money(upstream.costCny);
    ids[`${upstream.upstream}_profit`] = money(upstream.profitCny);
  }
  ids.unmapped_records = { text: `${report.unmapped.channelCount} JT channels · ${report.unmapped.records} records` };
  ids.unmapped_revenue = money(report.unmapped.revenueCny);
  ids.unmapped_cost = { text: 'Unknown', tooltip: '' };
  ids.unmapped_profit = { text: '—', tooltip: '' };
  const me = report.channels.find(row => row.channel === 'me')!;
  ids.meCredits = { text: `ME: ${formatDecimal(me.credits!)} credits × ¥0.0099 · ${me.refundRecords} refund-status records; no cost adjustment.` };
  const records = report.channels.reduce((sum, row) => sum + BigInt(row.records), 0n);
  ids.status = {
    text: records === 0n ? 'No billing records in this date range.'
      : report.unmapped.channelCount ? `${report.unmapped.channelCount} unmapped JT channels in this range. Complete mappings to calculate overall gross profit.`
      : 'Gross profit = JT net revenue − imported upstream net cost. Check that all CSV exports cover this date range.',
    colour: report.unmapped.channelCount ? 'systemOrangeColor' : 'secondaryLabelColor',
  };
  return { update: { ids } };
}

export function reportFailed(message: string) {
  return { update: { ids: {
    ...controls(true), ...clearedAmounts(), resultRange: { text: 'No current results' },
    status: { text: message, colour: 'systemRedColor' },
  } } };
}

export function importStarted(): JSONActions {
  return { update: { ids: {
    ...controls(false), importButton: { enabled: false, text: 'Importing…' },
    importStatus: { text: 'Validating and importing the selected CSV…', colour: 'secondaryLabelColor' },
  } } };
}

export function importCompleted(result: ImportResult, report?: BillingReport): JSONActions {
  const base = report ? reportSucceeded(report) : reportFailed('Import complete. Query a valid date range to refresh the report.');
  return { update: { ids: {
    ...base.update!.ids,
    importStatus: {
      text: `${result.channel.toUpperCase()}: imported ${result.inserted} of ${result.records} records · ${result.skipped} duplicates skipped.`,
      colour: 'secondaryLabelColor',
    },
  } } };
}

export function importFailed(message: string): JSONActions {
  return { update: { ids: { ...controls(true), importStatus: { text: message, colour: 'systemRedColor' } } } };
}

export function mappingStarted(): JSONActions {
  return { update: { ids: {
    ...controls(false), mappingStatus: { text: 'Saving channel mapping…', colour: 'secondaryLabelColor' },
  } } };
}

export function mappingCompleted(channel: string | null, upstream: string, report?: BillingReport): JSONActions {
  const base = report ? reportSucceeded(report, channelKey(channel)) : reportFailed('Mapping saved. Query a valid date range to refresh the report.');
  return { update: { ids: {
    ...base.update!.ids,
    mappingStatus: { text: `Saved: ${channelName(channel)} → ${upstream.toUpperCase()}. Applies to all imported dates.`, colour: 'secondaryLabelColor' },
  } } };
}

export function mappingFailed(message: string): JSONActions {
  return { update: { ids: {
    ...controls(true), ...clearedAmounts(), resultRange: { text: 'Query to refresh the report' },
    mappingStatus: { text: message, colour: 'systemRedColor' },
    status: { text: 'Query to refresh the report after the mapping operation.', colour: 'secondaryLabelColor' },
  } } };
}
