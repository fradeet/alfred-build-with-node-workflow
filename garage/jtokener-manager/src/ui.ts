import type { Action, JSONActions, Label, SchemaAlfredUI, ViewFor } from 'alfred-ui-types/schema';
import { importStarted, loading, csvInspectStarted, csvSourceChanged } from './feedback.ts';
import type { Preset } from './dates.ts';
import { workflowDatabaseVariables, workflowMappingVariables } from './config.ts';

export function queryActions(preset?: Preset): readonly Action[] {
  return [
    { type: 'json', src: loading(preset) },
    {
      type: 'script', src: 'scripts/ui.mjs', async: true,
      args: ['billing', 'summary', '--output-format', 'ui',
        ...(preset ? ['--preset', preset] : ['--start', '{value:startDate.text}', '--end', '{value:endDate.text}'])],
    },
  ];
}
const panelIds = ['reportPanel', 'mappingPanel', 'importPanel', 'detailsPanel'] as const;
function showPanel(panel?: typeof panelIds[number]): JSONActions {
  return { update: { ids: Object.fromEntries(panelIds.map(id => [id, { hidden: id !== (panel ?? 'reportPanel') }])) } };
}
const panelButton = (text: string, panel?: typeof panelIds[number]) => ({
  type: 'button', text, events: [{ triggers: 'actioned', action: { type: 'json', src: showPanel(panel) } }],
} as const);
const leftAligned = { position: 'left' } as const;
const label = (text: string, extra: Partial<Label> = {}): Label => ({ type: 'label', text, ...extra });
export const importActions = [
  { type: 'json', src: importStarted() },
  {
    type: 'script', src: 'scripts/ui.mjs', async: true,
    args: ['billing', 'import', '--output-format', 'ui', '--channel', '{value:importChannel.selected.value}',
      '--file', '{var:import_ready_file}', '--billing-period', '{value:importPeriod.selected.value}', '--start', '{value:startDate.text}', '--end', '{value:endDate.text}'],
  },
] as const satisfies readonly Action[];

const importControls = {
  type: 'view', layout: 'inline', spacing: 10, constraints: leftAligned,
  components: [
    label('File source'),
    {
      type: 'picker', id: 'importChannel', selected: 'jt',
      items: [{ text: 'JT 收入', value: 'jt' }, { text: 'MYU 成本', value: 'myu' }, { text: 'ME 成本', value: 'me' }, { text: 'TYY 成本', value: 'tyy' }, { text: 'XH 成本', value: 'xh' }, { text: 'Bana cost', value: 'bana' }],
      accessibility: { label: 'File source' },
      events: [{ triggers: 'changed', action: { type: 'json', src: csvSourceChanged() } }],
    },
    {
      type: 'button', id: 'importButton', text: 'Select file…',
      events: [{ triggers: 'actioned', action: {
        type: 'json', src: { opendialog: {
          canchoosefiles: true, canchoosefolders: false, multiselect: false,
          filetypes: ['public.comma-separated-values-text', 'org.openxmlformats.spreadsheetml.sheet'],
          message: 'Select a billing CSV, or a Bana .xlsx balance-log export.',
          prompt: '选择', setvariable: 'import_file', action: [
            { type: 'json', src: csvInspectStarted() },
            { type: 'script', src: 'scripts/ui.mjs', async: true,
              args: ['billing', 'inspect-csv', '--channel', '{value:importChannel.selected.value}',
                '--file', '{var:import_file}', '--output-format', 'ui'] },
          ],
        } },
      } }],
    },
  ],
} as const satisfies ViewFor<'inline'>;
const dateControls = {
  type: 'view', layout: 'inline', spacing: 10, constraints: leftAligned,
  components: [
    label('开始'),
    {
      id: 'startDate', type: 'textfield', placeholder: 'YYYY-MM-DD', focus: true,
      constraints: { size: { width: 140 } }, accessibility: { label: '开始日期' },
      events: [{ triggers: 'actioned', action: queryActions() }],
    },
    label('结束'),
    {
      id: 'endDate', type: 'textfield', placeholder: 'YYYY-MM-DD',
      constraints: { size: { width: 140 } }, accessibility: { label: '结束日期（含当天）' },
      events: [{ triggers: 'actioned', action: queryActions() }],
    },
    { id: 'queryButton', type: 'button', text: '查询', shortcut: '⌘R', events: [{ triggers: 'actioned', action: queryActions() }] },
  ],
} as const satisfies ViewFor<'inline'>;
const presetButtons = {
  type: 'view', layout: 'inline', spacing: 8, constraints: leftAligned,
  components: ([['today', '今天'], ['yesterday', '昨天'], ['last7days', '近 7 天'], ['month', '本月']] as const)
    .map(([preset, text]) => ({
      type: 'view', id: `${preset}Selection`, layout: 'inline', padding: 3, cornerradius: 7,
      components: [{
        type: 'button', id: `${preset}Button`, text, bordered: false,
        events: [{ triggers: 'actioned', action: queryActions(preset) }],
      }],
    })),
} as const satisfies ViewFor<'inline'>;

const mappingControls = {
  id: 'mappingPanel', hidden: true, type: 'view', layout: 'border', spacing: 8, padding: 12,
  background: { light: '#00000005', dark: '#ffffff08' }, cornerradius: 8,
  components: [
    { type: 'view', layout: 'inline', direction: 'vertical', spacing: 8, constraints: { region: 'top' }, components: [
      label('JT 渠道映射', { font: { size: 16, weight: 'semibold' } }),
      label('在工作流配置的「渠道映射」中修改后，重新打开窗口。每行一个上游：myu=9,12 · me=3 · tyy=15 · xh=20 · bana=21。', {
        id: 'mappingStatus', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap',
      }),
    ] },
    {
      type: 'dataview', id: 'mappingChannel', placeholder: '查询后显示渠道映射',
      constraints: { region: 'centre' }, accessibility: { label: 'JT 渠道及当前上游归属' },
      behaviour: { selection: { allowempty: true } },
      cell: { height: 36, root: label('', { id: 'mappingText' }) }, data: { src: [] },
    },
    { ...panelButton('完成'), constraints: { region: 'bottom', position: 'left' } },
  ],
} as const satisfies ViewFor<'border'>;

const tableHeadings = ['上游', 'JT 净收入', '净成本', '毛利'];
const tableHeader = {
  type: 'view', layout: 'flex', rows: 1, cols: 4, spacing: 10, padding: 8,
  components: tableHeadings.map((text, col) => ({
    ...label(text, { font: { size: 12, weight: 'semibold' }, colour: 'secondaryLabelColor', textalign: col === 0 ? 'left' : 'right' }),
    constraints: { grid: { row: 0, col, colweight: col === 0 ? 1 : 0.6 } },
  })),
} as const satisfies ViewFor<'flex'>;

const totals = {
  type: 'view', layout: 'flex', rows: 1, cols: 3, spacing: 16, padding: 16, cornerradius: 10,
  background: { light: '#00000008', dark: '#ffffff0d' },
  components: ([['JT 净收入', 'totalAmount'], ['已导入净成本', 'costAmount'], ['整体毛利', 'profitAmount']] as const)
    .map(([title, id], col) => ({
      type: 'view', layout: 'inline', direction: 'vertical', spacing: 6,
      constraints: { grid: { row: 0, col, colweight: 1 } },
      components: [label(title, { colour: 'secondaryLabelColor', font: { size: 12 } }),
        label('—', { id, selectable: true, font: { size: 24, weight: 'bold', monospaced: 'digits' } }),
        ...(id === 'profitAmount' ? [label('倍率 —', { id: 'profitMultiplier', colour: 'secondaryLabelColor', font: { size: 11 },
          tooltip: '倍率 = 净收入 ÷ 净成本；净成本为零或渠道未完整映射时不计算。' })] : []),
        label('—', { id: `${id}Hint`, colour: 'secondaryLabelColor', font: { size: 11 }, linebreak: 'wordwrap' })],
    })),
} as const satisfies ViewFor<'flex'>;

const reportTable = {
  id: 'reportPanel', type: 'view', layout: 'border',
  components: [
    { ...tableHeader, constraints: { region: 'top' } },
    {
      id: 'reportRows', type: 'dataview', constraints: { region: 'centre' },
      placeholder: '查询后显示收入与成本', behaviour: { selection: { allowempty: true } },
      data: { src: [] },
      cell: { height: 56, root: {
        type: 'view', layout: 'border', padding: 8, spacing: 4,
        components: [
          { type: 'view', layout: 'flex', rows: 1, cols: 4, spacing: 10, constraints: { region: 'centre' },
            components: ['name', 'revenue', 'cost', 'profit'].map((field, col) => ({
              ...label('—', { id: field, textalign: col === 0 ? 'left' : 'right',
                font: { size: 15, weight: field === 'name' || field === 'profit' ? 'semibold' : 'regular', monospaced: 'digits' } }),
              constraints: { grid: { row: 0, col, colweight: col === 0 ? 1 : 0.6 } },
            })),
          },
          { type: 'view', layout: 'flex', rows: 1, cols: 4, spacing: 10, constraints: { region: 'bottom' }, components: [
            { ...label('', { id: 'records', colour: 'secondaryLabelColor', font: { size: 11 } }),
              constraints: { grid: { row: 0, col: 0, colspan: 3, colweight: 1 } } },
            { ...label('倍率 —', { id: 'multiplier', colour: 'secondaryLabelColor', textalign: 'right', font: { size: 11, monospaced: 'digits' } }),
              constraints: { grid: { row: 0, col: 3, colweight: 0.6 } } },
          ] },
        ],
      } },
    },
  ],
} as const satisfies ViewFor<'border'>;

export const ui = {
  variablesconfig: Object.fromEntries([...workflowDatabaseVariables, ...workflowMappingVariables].map(name => [name, { src: 'variable', scriptenv: true } as const])),
  iconpath: '../icon.png',
  window: {
    title: 'Jtokener 收入与成本',
    resizeable: false, fullscreenable: false,
    root: {
      type: 'view', layout: 'border', padding: 20, spacing: 12,
      events: [{ triggers: 'launched', action: queryActions('today') }],
      components: [
        { type: 'view', layout: 'inline', direction: 'vertical', spacing: 12, constraints: { region: 'top' }, components: [
          label('收入与成本', { font: { size: 22, weight: 'bold' } }),
          { type: 'view', layout: 'inline', direction: 'vertical', spacing: 8,
            components: [dateControls, presetButtons,
              label('加载中…', { id: 'resultRange', colour: 'secondaryLabelColor', font: { size: 11 } })] },
          totals,
          label('加载中…', { id: 'status', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
        ] },
        { type: 'view', layout: 'inline', spacing: 8, constraints: { region: 'bottom' }, components: [
          panelButton('查看映射…', 'mappingPanel'),
          panelButton('导入数据…', 'importPanel'),
          panelButton('计算说明', 'detailsPanel'),
        ] },
        // Hidden views retain their layout space in Alfred UI. Stack the panels
        // so they share one area and preserve selections and operation feedback.
        { type: 'view', layout: 'stack', constraints: { region: 'centre' }, components: [
          reportTable,
          mappingControls,
          { id: 'importPanel', hidden: true, type: 'view', layout: 'inline', direction: 'vertical', spacing: 10, padding: 12,
            background: { light: '#00000005', dark: '#ffffff08' }, cornerradius: 8,
            components: [
              importControls,
              { type: 'view', layout: 'inline', spacing: 10, constraints: leftAligned, components: [
                label('账期'),
                { type: 'picker', id: 'importPeriod', selected: 'all',
                  items: [{ text: 'Select a file first', value: 'all' }], accessibility: { label: '需要替换的 TYY 账期' } },
                { type: 'button', id: 'importConfirmButton', text: '导入',
                  events: [{ triggers: 'actioned', action: importActions }] },
              ] },
              label('请导入覆盖相同日期范围的 JT 收入及上游成本 CSV。', { id: 'importStatus', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
              { ...panelButton('完成'), constraints: leftAligned },
            ] },
          { id: 'detailsPanel', hidden: true, type: 'view', layout: 'inline', direction: 'vertical', spacing: 8, padding: 12,
            background: { light: '#00000005', dark: '#ffffff08' }, cornerradius: 8,
            components: [
              label('计算说明', { font: { size: 15, weight: 'semibold' } }),
              label('已映射毛利：—', { id: 'mappedProfit', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
              label('ME：1 积分 = ¥0.0099，退款状态不影响成本。', { id: 'meCredits', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
              label('Bana: CNY balance changes; positive refunds reduce total cost.', { colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
              label('XH：⚡1 = ¥1，仅 usage 计入成本，unfreeze 不参与计算。', { colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
              label('毛利 = JT 净收入 − 已导入上游净成本。没有记录不代表导出数据完整。', { colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
              { ...panelButton('完成'), constraints: leftAligned },
            ] },
        ] },
      ],
    },
  },
} as const satisfies SchemaAlfredUI;
