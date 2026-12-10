import { basename } from 'node:path';
import type { Channel } from './billing.ts';
import type { ComponentUpdate, JSONActions } from 'alfred-ui-types/schema';
import { type BillingReport } from './billing.ts';
import { formatCny, formatDecimal } from './money.ts';
import type { ImportResult } from './import.ts';
import { presets, type Preset } from './dates.ts';
import { channelKey, channelName } from './mappings.ts';

export const controlIds = [
  'startDate', 'endDate', 'queryButton', 'todayButton', 'yesterdayButton', 'last7daysButton', 'monthButton',
  'importChannel', 'importButton', 'importPeriod', 'importConfirmButton', 'mappingChannel', 'mapMyuButton', 'mapMeButton', 'mapTyyButton', 'unmapButton',
] as const;

function controls(enabled: boolean): Record<string, ComponentUpdate> {
  return {
    ...Object.fromEntries(controlIds.map(id => [id, { enabled }])),
    importButton: { enabled, text: 'Select CSV…' },
    queryButton: { enabled, text: 'Query' },
  };
}

function clearedAmounts(): Record<string, ComponentUpdate> {
  const ids: Record<string, ComponentUpdate> = {
    totalAmount: { text: '—', tooltip: '' }, costAmount: { text: '—', tooltip: '' },
    profitAmount: { text: '—', tooltip: '' },
    totalAmountHint: { text: 'JT net revenue in selected range' },
    costAmountHint: { text: 'Imported MYU + ME + TYY costs' },
    profitAmountHint: { text: 'Query to calculate gross profit' },
    resolveMappingsButton: { hidden: true, enabled: false },
    unmapped_name: { colour: 'secondaryLabelColor' },
    mappedProfit: { text: 'Mapped gross profit: —' },
    meCredits: { text: 'ME: 1 credit = ¥0.0099. Refund status does not change cost.' },
  };
  for (const channel of ['myu', 'me', 'tyy', 'unmapped']) {
    for (const field of ['revenue', 'cost', 'profit', 'records']) ids[`${channel}_${field}`] = { text: '—', tooltip: '' };
  }
  return ids;
}

export function loading(preset?: Preset): JSONActions {
  return { update: { ids: {
    ...controls(false), ...clearedAmounts(),
    // Keep native button styling stable during its action/press animation.
    // Selection is drawn by the surrounding view instead.
    ...Object.fromEntries(presets.map(value => [`${value}Selection`, {
      background: value === preset ? { light: '#007aff20', dark: '#0a84ff38' } : null,
    }])),
    queryButton: { enabled: false, text: 'Querying…' },
    resultRange: { text: 'Loading selected date range…' },
    status: { text: 'Querying revenue and upstream costs…', colour: 'secondaryLabelColor' },
  } } };
}

export function reportSucceeded(report: BillingReport, selectedChannel?: string) {
  const money = (value: string): ComponentUpdate => ({ text: formatCny(value), tooltip: `CNY ${value}` });
  const records = report.channels.reduce((sum, row) => sum + BigInt(row.records), 0n);
  const ids: Record<string, ComponentUpdate> = {
    ...controls(true),
    startDate: { enabled: true, text: report.range.start }, endDate: { enabled: true, text: report.range.end },
    resultRange: { text: `${report.range.start} → ${report.range.end} · CNY · Asia/Shanghai` },
    totalAmount: money(report.revenueCny), costAmount: money(report.costCny),
    profitAmount: report.profitCny === null || records === 0n ? { text: '—', tooltip: records === 0n ? 'No billing records in this date range.' : 'Map every JT channel in this date range to calculate overall gross profit.' } : money(report.profitCny),
    totalAmountHint: { text: `${report.channels.find(row => row.channel === 'jt')!.records} JT records` },
    costAmountHint: { text: 'Imported MYU + ME + TYY costs' },
    profitAmountHint: {
      text: records === 0n ? 'No records in selected range' : report.profitCny === null
        ? `Mapped gross profit: ${formatCny(report.mappedProfitCny)} · Partial` : 'JT revenue − imported cost',
    },
    resolveMappingsButton: { hidden: !report.unmapped.channelCount, enabled: true },
    unmapped_name: { colour: report.unmapped.channelCount ? 'systemOrangeColor' : 'secondaryLabelColor' },
    mappedProfit: { text: `Mapped gross profit: ${formatCny(report.mappedProfitCny)}${report.profitCny === null ? ' · Partial revenue; all imported upstream costs included.' : ''}` },
    mappingChannel: {
      enabled: true,
      items: [{ text: 'Select a JT channel…', value: '__select__' }, ...[...report.jtChannels].sort((a, b) => Number(a.upstream !== null) - Number(b.upstream !== null)).map(row => ({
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
    ids[`${upstream.upstream}_revenue`] = upstream.revenueRecords === '0' ? { text: 'No records', tooltip: '' } : money(upstream.revenueCny);
    ids[`${upstream.upstream}_cost`] = upstream.costRecords === '0' ? { text: 'No records', tooltip: '' } : money(upstream.costCny);
    ids[`${upstream.upstream}_profit`] = upstream.revenueRecords === '0' && upstream.costRecords === '0' ? { text: '—', tooltip: '' } : money(upstream.profitCny);
  }
  ids.unmapped_records = { text: `${report.unmapped.channelCount} JT channels · ${report.unmapped.records} records` };
  ids.unmapped_revenue = report.unmapped.records === '0' ? { text: 'No records', tooltip: '' } : money(report.unmapped.revenueCny);
  ids.unmapped_cost = { text: '—', tooltip: report.unmapped.channelCount ? 'Upstream cost cannot be attributed until these JT channels are mapped.' : '' };
  ids.unmapped_profit = { text: '—', tooltip: '' };
  const me = report.channels.find(row => row.channel === 'me')!;
  ids.meCredits = { text: `ME: ${formatDecimal(me.credits!)} credits × ¥0.0099 · ${me.refundRecords} refund-status records; no cost adjustment.` };
  ids.status = {
    text: records === 0n ? 'No billing records in this date range.'
      : report.unmapped.channelCount ? `${report.unmapped.channelCount} JT channels unmapped · ${formatCny(report.unmapped.revenueCny)} revenue. Map channels to calculate overall profit.`
      : 'All channels in this range are mapped. Check that CSV exports cover the same dates.',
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
      text: result.channel === 'tyy'
        ? `TYY ${result.billingPeriod}: replaced ${result.replaced} old records with ${result.inserted} CSV records. All source rows retained.`
        : `${result.channel.toUpperCase()}: imported ${result.inserted} of ${result.records} records · ${result.skipped} duplicates skipped.`,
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

export function csvPrepared(channel: Channel, file: string, records: number, periods: string[]): JSONActions {
  return { variables: { import_ready_file: file }, update: { ids: {
    ...controls(true),
    importPeriod: {
      items: periods.length ? periods.map(value => ({ text: value, value })) : [{ text: 'All records', value: 'all' }],
      selected: periods[0] ?? 'all',
    },
    importStatus: { text: `${channel.toUpperCase()}: ${basename(file)} · ${records} records. ${channel === 'tyy' ? 'Select one billing period. Import replaces all stored records in that period.' : 'Click Import to continue. Existing records are skipped.'}`, colour: 'secondaryLabelColor' },
  } } };
}

export function csvInspectStarted(): JSONActions {
  return { variables: { import_ready_file: '' }, update: { ids: {
    ...controls(false), importStatus: { text: 'Reading CSV and billing periods…', colour: 'secondaryLabelColor' },
    importPeriod: { items: [{ text: 'Select a CSV first', value: 'all' }], selected: 'all' },
  } } };
}

export function csvSourceChanged(): JSONActions {
  return { variables: { import_ready_file: '' }, update: { ids: {
    importStatus: { text: 'Select a CSV for this source before importing.', colour: 'secondaryLabelColor' },
    importPeriod: { items: [{ text: 'Select a CSV first', value: 'all' }], selected: 'all' },
  } } };
}
