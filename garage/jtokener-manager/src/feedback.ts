import { basename } from 'node:path';
import type { Channel } from './billing.ts';
import type { ComponentUpdate, JSONActions } from 'alfred-ui-types/schema';
import { type BillingReport } from './billing.ts';
import { formatCny, formatDecimal, formatMultiplier } from './money.ts';
import type { ImportResult } from './import.ts';
import { presets, type Preset } from './dates.ts';
import { channelKey } from './mappings.ts';

const channelName = (name: string | null) => name === null ? '（缺失渠道）' : name === '' ? '（空渠道）' : name;

export const controlIds = [
  'startDate', 'endDate', 'queryButton', 'todayButton', 'yesterdayButton', 'last7daysButton', 'monthButton',
  'importChannel', 'importButton', 'mappingChannel',
] as const;

function controls(enabled: boolean): Record<string, ComponentUpdate> {
  return {
    ...Object.fromEntries(controlIds.map(id => [id, { enabled }])),
    importButton: { enabled, text: '选择文件…' },
    importConfirmButton: { enabled: enabled ? '{var:import_ready}' : false, text: '{var:import_submit_text}' },
    importPeriod: { enabled: enabled ? '{var:import_has_period}' : false },
    queryButton: { enabled, text: '查询' },
  };
}

function withReportRows(ids: Record<string, ComponentUpdate>): Record<string, ComponentUpdate> {
  const src = ['myu', 'me', 'tyy', 'xh', 'bana', 'unmapped'].map(channel => {
    const row: Record<string, string> = { uid: channel, 'name.text': channel === 'unmapped' ? '未映射' : channel.toUpperCase() };
    const name = ids[`${channel}_name`];
    if (typeof name?.colour === 'string') row['name.colour'] = name.colour;
    else row['name.colour'] = 'labelColor';
    delete ids[`${channel}_name`];
    for (const field of ['revenue', 'cost', 'profit', 'records', 'revenueRecords', 'costRecords', 'multiplier']) {
      const update = ids[`${channel}_${field}`];
      row[`${field}.text`] = typeof update?.text === 'string' ? update.text : field === 'multiplier' ? '倍率 —' : '—';
      row[`${field}.tooltip`] = typeof update?.tooltip === 'string' ? update.tooltip : '';
      delete ids[`${channel}_${field}`];
    }
    return row;
  });
  return { ...ids, reportRows: { data: { src } } };
}

function clearedAmounts(enabled = false): Record<string, ComponentUpdate> {
  const ids: Record<string, ComponentUpdate> = {
    totalAmount: { text: '—', tooltip: '' }, costAmount: { text: '—', tooltip: '' },
    profitAmount: { text: '—', tooltip: '' },
    totalAmountHint: { text: '—' },
    unmapped_name: { colour: 'secondaryLabelColor' },
    mappedProfit: { text: '已映射毛利：—' },
    mappingChannel: { enabled, data: { src: [] } },
    meCredits: { text: 'ME：1 积分 = ¥0.0099，退款状态不影响成本。' },
  };
  for (const channel of ['myu', 'me', 'tyy', 'xh', 'bana', 'unmapped']) {
    for (const field of ['revenue', 'cost', 'profit', 'records', 'revenueRecords', 'costRecords', 'multiplier']) ids[`${channel}_${field}`] = { text: field === 'multiplier' ? '倍率 —' : '—', tooltip: '' };
  }
  return withReportRows(ids);
}

export function loading(preset?: Preset): JSONActions {
  return { update: { relayout: true, ids: {
    ...controls(false), ...clearedAmounts(),
    // Keep native button styling stable during its action/press animation.
    // Selection is drawn by the surrounding view instead.
    ...Object.fromEntries(presets.map(value => [`${value}Selection`, {
      background: value === preset ? { light: '#007aff20', dark: '#0a84ff38' } : null,
    }])),
    queryButton: { enabled: false, text: '查询中…' },
    resultRange: { hidden: false, text: '正在加载所选日期范围…' },
    status: { hidden: true, text: '', colour: 'secondaryLabelColor' },
  } } };
}

export function reportSucceeded(report: BillingReport) {
  const money = (value: string): ComponentUpdate => ({ text: formatCny(value), tooltip: `人民币 ${value}` });
  const records = report.channels.reduce((sum, row) => sum + BigInt(row.records), 0n);
  const ids: Record<string, ComponentUpdate> = {
    ...controls(true),
    startDate: { enabled: true, text: report.range.start }, endDate: { enabled: true, text: report.range.end },
    resultRange: { hidden: records === 0n, text: `${report.range.start} → ${report.range.end} · 人民币 · 上海时区` },
    totalAmount: money(report.revenueCny), costAmount: money(report.costCny),
    profitAmount: report.profitCny === null || records === 0n ? { text: '—', tooltip: records === 0n ? '此日期范围内没有账单记录。' : '请为此日期范围内的所有 JT 渠道配置映射，以计算整体毛利。' } : money(report.profitCny),
    totalAmountHint: { text: `${report.channels.find(row => row.channel === 'jt')!.records} 笔` },
    unmapped_name: { colour: report.unmapped.channelCount ? 'systemOrangeColor' : 'secondaryLabelColor' },
    mappedProfit: { text: `已映射毛利：${formatCny(report.mappedProfitCny)}${report.profitCny === null ? ' · 收入仅含已映射部分，成本包含全部已导入上游成本。' : ''}` },
    mappingChannel: {
      enabled: true,
      data: { src: [...report.jtChannels].sort((a, b) => Number(a.upstream !== null) - Number(b.upstream !== null)).map(row => ({
        uid: channelKey(row.name),
        'mappingText.text': `${channelName(row.name)} → ${row.upstream?.toUpperCase() ?? '未映射'} · ${row.records} 笔记录`,
        'mappingText.tooltip': `${channelName(row.name)} → ${row.upstream?.toUpperCase() ?? '未映射'} · ${row.records} 笔记录`,
      })) },
    },
  };
  for (const upstream of report.upstreams) {
    ids[`${upstream.upstream}_multiplier`] = {
      text: `倍率 ${formatMultiplier(upstream.revenueCny, upstream.costCny)}`,
      tooltip: '倍率 = JT 净收入 ÷ 净成本；按原始金额计算，四舍五入至两位小数。',
    };
    ids[`${upstream.upstream}_records`] = {
      text: `${upstream.jtChannels.length} 渠道`,
      tooltip: upstream.jtChannels.map(channelName).join('\n'),
    };
    ids[`${upstream.upstream}_revenueRecords`] = { text: `${upstream.revenueRecords} 笔` };
    ids[`${upstream.upstream}_costRecords`] = { text: `${upstream.costRecords} 笔` };
    ids[`${upstream.upstream}_revenue`] = upstream.revenueRecords === '0' ? { text: '无记录', tooltip: '' } : money(upstream.revenueCny);
    ids[`${upstream.upstream}_cost`] = upstream.costRecords === '0' ? { text: '无记录', tooltip: '' } : money(upstream.costCny);
    ids[`${upstream.upstream}_profit`] = upstream.revenueRecords === '0' && upstream.costRecords === '0' ? { text: '—', tooltip: '' } : money(upstream.profitCny);
  }
  ids.unmapped_records = { text: `${report.unmapped.channelCount} 渠道` };
  ids.unmapped_revenueRecords = { text: `${report.unmapped.records} 笔` };
  ids.unmapped_costRecords = { text: '' };
  ids.unmapped_revenue = report.unmapped.records === '0' ? { text: '无记录', tooltip: '' } : money(report.unmapped.revenueCny);
  ids.unmapped_cost = { text: '—', tooltip: report.unmapped.channelCount ? '完成这些 JT 渠道的映射后才能归属上游成本。' : '' };
  ids.unmapped_profit = { text: '—', tooltip: '' };
  const me = report.channels.find(row => row.channel === 'me')!;
  ids.meCredits = { text: `ME：${formatDecimal(me.credits!)} 积分 × ¥0.0099 · ${me.refundRecords} 笔退款状态记录，不调整成本。` };
  ids.status = { text: records === 0n ? '此日期范围内没有账单记录。' : '', hidden: records !== 0n, colour: 'secondaryLabelColor' };
  return { update: { relayout: true, ids: withReportRows(ids) } };
}

export function reportFailed(message: string) {
  return { update: { relayout: true, ids: {
    ...controls(true), ...clearedAmounts(true), resultRange: { hidden: true, text: '暂无查询结果' },
    status: { hidden: false, text: message, colour: 'systemRedColor' },
  } } };
}

export function importStarted(): JSONActions {
  return { update: { ids: {
    ...controls(false), importConfirmButton: { enabled: false, text: '导入中…' },
    importStatus: { text: '正在校验并导入所选账单…', colour: 'secondaryLabelColor' },
  } } };
}

export function importCompleted(result: ImportResult, report?: BillingReport): JSONActions {
  const base = report ? reportSucceeded(report) : reportFailed('导入已完成，请查询有效日期范围以刷新报表。');
  return { variables: { import_ready: false, import_ready_file: '', import_submit_text: '导入账单' }, update: { relayout: true, ids: {
    ...base.update!.ids,
    importConfirmButton: { enabled: false, text: '导入账单' },
    importStatus: {
      text: result.channel === 'tyy'
        ? `TYY ${result.billingPeriod}：已替换 ${result.replaced} 笔旧记录，导入 ${result.inserted} 笔 CSV 记录，保留全部源数据行。`
        : `${result.channel.toUpperCase()}：共 ${result.records} 笔，已导入 ${result.inserted} 笔 · 跳过 ${result.skipped} 笔重复记录。${result.excluded ? ` 已排除 ${result.excluded} 笔充值或余额调整记录。` : ''}`,
      colour: 'secondaryLabelColor',
    },
  } } };
}

export function importFailed(message: string): JSONActions {
  return { variables: { import_ready: false, import_ready_file: '', import_submit_text: '导入账单' }, update: { ids: {
    ...controls(true), importConfirmButton: { enabled: false, text: '导入账单' },
    importFile: { text: '请重新选择账单文件', tooltip: '' },
    importStatus: { text: `${message} 请重新选择文件后重试。`, colour: 'systemRedColor' },
  } } };
}

export function csvPrepared(channel: Channel, file: string, records: number, periods: string[], excluded = 0): JSONActions {
  return { variables: { import_ready_file: file, import_ready: true, import_has_period: channel === 'tyy',
    import_submit_text: channel === 'tyy' ? '替换所选账期' : '导入账单' }, update: { ids: {
    ...controls(true),
    importConfirmButton: { enabled: true, text: channel === 'tyy' ? '替换所选账期' : '导入账单' },
    importFile: { text: `${basename(file)} · ${records} 笔记录`, tooltip: file },
    importPeriodRow: { hidden: channel !== 'tyy' },
    importScope: { hidden: channel === 'tyy' },
    importPeriod: {
      enabled: channel === 'tyy',
      items: periods.length ? periods.map(value => ({ text: value, value })) : [{ text: '全部记录', value: 'all' }],
      selected: periods[0] ?? 'all',
    },
    importStatus: { text: `文件校验通过。${excluded ? ` 已排除 ${excluded} 笔充值或余额调整记录。` : ''} ${channel === 'tyy' ? '请选择一个账期，导入将替换该账期的全部已有记录。' : '点击「导入账单」继续，已有记录将跳过。'}`, colour: 'secondaryLabelColor' },
  } } };
}

export function csvInspectStarted(): JSONActions {
  return { variables: { import_ready_file: '', import_ready: false, import_has_period: false, import_submit_text: '导入账单' }, update: { ids: {
    ...controls(false),
    importFile: { text: '正在校验所选文件…', tooltip: '' },
    importStatus: { text: '正在读取并校验账单文件…', colour: 'secondaryLabelColor' },
    importPeriod: { enabled: false, items: [{ text: '请先选择文件', value: 'all' }], selected: 'all' },
  } } };
}

export function csvSourceChanged(): JSONActions {
  return { variables: { import_ready_file: '', import_ready: false, import_has_period: false, import_submit_text: '导入账单' }, update: { ids: {
    importConfirmButton: { enabled: false, text: '导入账单' },
    importFile: { text: '尚未选择文件', tooltip: '' },
    importPeriodRow: { hidden: true }, importScope: { hidden: false },
    importStatus: { text: '已切换来源，请重新选择对应的账单文件。', colour: 'secondaryLabelColor' },
    importPeriod: { enabled: false, items: [{ text: '请先选择文件', value: 'all' }], selected: 'all' },
  } } };
}
