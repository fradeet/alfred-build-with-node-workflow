import type { Action, JSONActions, JSONValue, Label, SchemaAlfredUI, ViewFor } from 'alfred-ui-types/schema';
import type { TemplateReference } from 'alfred-ui-types/context';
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
const panelIds = ['reportPage', 'mappingPanel', 'importPanel', 'detailsPanel'] as const;
function showPanel(panel?: typeof panelIds[number]) {
  return { update: { ids: Object.fromEntries(panelIds.map(id => [id, { hidden: id !== (panel ?? 'reportPage') }])) } } satisfies JSONActions;
}
const panelButton = (text: string, panel?: typeof panelIds[number]) => ({
  type: 'template', src: 'panelButton', params: { text, action: showPanel(panel) },
} as const satisfies TemplateReference<typeof templates>);
const leftAligned = { position: 'left' } as const;
const label = (text: string, extra: Partial<Label> = {}): Label => ({ type: 'label', text, ...extra });
const templates = {
  panelButton: {
    type: 'button', text: '{param:text}',
    events: [{ triggers: 'actioned', action: { type: 'json', src: '{param:action}' } }],
  },
  presetButton: {
    type: 'view', layout: 'inline', padding: 3, cornerradius: 7,
    components: [{
      type: 'button', id: '{param:preset}Button', text: '{param:text}', bordered: false,
      events: [{ triggers: 'actioned', action: '{param:actions}' }],
    }],
  },
  amountCell: {
    type: 'view', layout: 'border', spacing: 6,
    components: [
      {
        type: 'label', text: '—', id: '{param:valueId}', textalign: 'right',
        font: { size: 15, weight: '{param:weight}', monospaced: 'digits' },
        constraints: { region: 'centre', position: 'bottomright', stretch: 'horizontal' },
      },
      {
        type: 'label', text: '', id: '{param:hintId}', colour: 'secondaryLabelColor', textalign: 'left',
        font: { size: 11, monospaced: 'digits' },
        constraints: { region: 'right', position: 'bottomleft', stretch: 'horizontal', size: { width: '{param:hintWidth}' } },
      },
    ],
  },
} as const satisfies NonNullable<SchemaAlfredUI['templates']>;
export const importActions = [
  { type: 'json', src: importStarted() },
  {
    type: 'script', src: 'scripts/ui.mjs', async: true,
    args: ['billing', 'import', '--output-format', 'ui', '--channel', '{value:importChannel.selected.value}',
      '--file', '{var:import_ready_file}', '--billing-period', '{value:importPeriod.selected.value}', '--start', '{value:startDate.text}', '--end', '{value:endDate.text}'],
  },
] as const satisfies readonly Action[];

const importControls = {
  type: 'view', layout: 'inline', spacing: 6, constraints: leftAligned,
  components: [
    label('账单来源'),
    {
      type: 'picker', id: 'importChannel', selected: 'jt',
      items: [{ text: 'JT 收入', value: 'jt' }, { text: 'MYU 成本', value: 'myu' }, { text: 'ME 成本', value: 'me' }, { text: 'TYY 成本', value: 'tyy' }, { text: 'XH 成本', value: 'xh' }, { text: 'Bana 成本', value: 'bana' }],
      accessibility: { label: '账单来源' },
      events: [{ triggers: 'changed', action: { type: 'json', src: csvSourceChanged() } }],
    },
    {
      type: 'button', id: 'importButton', text: '选择文件…',
      events: [{ triggers: 'actioned', action: {
        type: 'json', src: { opendialog: {
          canchoosefiles: true, canchoosefolders: false, multiselect: false,
          filetypes: ['public.comma-separated-values-text', 'org.openxmlformats.spreadsheetml.sheet'],
          message: '请选择账单 CSV 文件；Bana 也支持余额明细 Excel（.xlsx）。',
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
  type: 'view', layout: 'border', spacing: 8,
  components: [
    { type: 'view', layout: 'form', spacing: 6, constraints: { region: 'centre' }, components: [
      label('开始', { constraints: { position: 'right' } }),
      { id: 'startDate', type: 'textfield', placeholder: 'YYYY-MM-DD', focus: true,
        constraints: { size: { width: 140 } }, accessibility: { label: '开始日期' },
        events: [{ triggers: 'actioned', action: queryActions() }] },
      label('结束', { constraints: { position: 'right' } }),
      { id: 'endDate', type: 'textfield', placeholder: 'YYYY-MM-DD',
        constraints: { size: { width: 140 } }, accessibility: { label: '结束日期（含当天）' },
        events: [{ triggers: 'actioned', action: queryActions() }] },
    ] },
    { id: 'queryButton', type: 'button', text: '查询', shortcut: '⌘R',
      constraints: { region: 'right', position: 'bottomright' },
      events: [{ triggers: 'actioned', action: queryActions() }] },
  ],
} as const satisfies ViewFor<'border'>;
const presetButtons = {
  type: 'view', layout: 'inline', spacing: 8, constraints: leftAligned,
  components: ([['today', '今天'], ['yesterday', '昨天'], ['last7days', '近 7 天'], ['month', '本月']] as const)
    .map(([preset, text]) => ({
      type: 'template', src: 'presetButton', id: `${preset}Selection`,
      // Action interfaces describe JSON but do not have JSONValue's index signature.
      params: { preset: preset, text, actions: queryActions(preset) as unknown as readonly JSONValue[] },
    } as const satisfies TemplateReference<typeof templates>)),
} as const satisfies ViewFor<'inline'>;

const mappingControls = {
  id: 'mappingPanel', hidden: true, type: 'view', layout: 'border', spacing: 12,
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
    { ...panelButton('返回报表'), constraints: { region: 'bottom', position: 'left' } },
  ],
} as const satisfies ViewFor<'border'>;

// Reserve metadata columns independently of their current text length.
const metadataWidths = [0, 44, 44, 80] as const;
const tableHeadings = ['上游', 'JT 净收入', '净成本', '毛利'];
// Share the column layout so headings and amounts stay aligned.
const reportColumns = { type: 'view', layout: 'grid', rows: 1, cols: 4, spacing: 10 } as const;
const tableHeader = {
  ...reportColumns, padding: 8,
  components: tableHeadings.map((text, col) => label(text, {
    font: { size: 12, weight: 'semibold' }, colour: 'secondaryLabelColor', textalign: col === 0 ? 'left' : 'right',
    constraints: { insets: { right: col === 0 ? 0 : metadataWidths[col]! + 6 } },
  })),
} as const satisfies ViewFor<'grid'>;

const totals = {
  type: 'view', layout: 'grid', rows: 1, cols: 3, spacing: 12, padding: 12, cornerradius: 10,
  background: { light: '#00000008', dark: '#ffffff0d' },
  components: ([['JT 净收入', 'totalAmount'], ['已导入净成本', 'costAmount'], ['整体毛利', 'profitAmount']] as const)
    .map(([title, id]) => ({
      type: 'view', layout: 'inline', direction: 'vertical', spacing: 8,
      components: [label(title, { colour: 'secondaryLabelColor', font: { size: 12 } }),
        { type: 'view', layout: 'border', spacing: 6, constraints: { size: { height: 30 } }, components: [
          { ...label('—', { id, selectable: true, font: { size: 22, weight: 'bold', monospaced: 'digits' } }),
            constraints: { region: 'centre', position: 'bottomleft', stretch: 'horizontal' } },
          ...(id === 'totalAmount' ? [{ ...label('—', { id: 'totalAmountHint', colour: 'secondaryLabelColor', font: { size: 11 } }),
            constraints: { region: 'right', position: 'bottomleft', stretch: 'horizontal', size: { width: 36 } } } as const] : []),
        ] },
      ],
    })),
} as const satisfies ViewFor<'grid'>;

// Numeric cells fill their grid slot. Metadata has a stable width, so amounts
// and multiplier labels align across rows even when their text lengths differ.
const rowFields = [
  ['name', 'records'], ['revenue', 'revenueRecords'], ['cost', 'costRecords'], ['profit', 'multiplier'],
] as const;
const reportTable = {
  id: 'reportPanel', type: 'view', layout: 'border',
  components: [
    { ...tableHeader, constraints: { region: 'top' } },
    {
      id: 'reportRows', type: 'dataview', constraints: { region: 'centre' },
      placeholder: '查询后显示收入与成本', behaviour: { selection: { allowempty: true } },
      data: { src: [] },
      cell: { height: 44, root: {
        ...reportColumns, padding: 8,
        components: rowFields.map(([field, hint], col) => (col === 0 ? {
          type: 'view', layout: 'inline', spacing: 6, constraints: { position: 'bottomleft' },
          components: [
            label('—', { id: field, constraints: { position: 'bottomleft' }, font: { size: 15, weight: 'semibold' } }),
            label('', { id: hint, colour: 'secondaryLabelColor', font: { size: 11 }, constraints: { position: 'bottomleft' } }),
          ],
        } as const : {
          type: 'template', src: 'amountCell',
          params: { valueId: field, hintId: hint, hintWidth: metadataWidths[col]!, weight: field === 'profit' ? 'semibold' : 'regular' },
        } as const satisfies TemplateReference<typeof templates>)),
      } },
    },
  ],
} as const satisfies ViewFor<'border'>;

const reportPage = {
  id: 'reportPage', type: 'view', layout: 'border', spacing: 12,
  components: [
    { type: 'view', layout: 'inline', direction: 'vertical', spacing: 12, constraints: { region: 'top' }, components: [
      { type: 'view', layout: 'border', spacing: 20, components: [
        { type: 'view', layout: 'inline', direction: 'vertical', spacing: 8,
          constraints: { region: 'left', position: 'topleft' }, components: [dateControls, presetButtons] },
        { ...totals, constraints: { region: 'centre' } },
      ] },
      { type: 'view', layout: 'stack', components: [
        label('加载中…', { id: 'resultRange', colour: 'secondaryLabelColor', font: { size: 11 } }),
        label('', { id: 'status', hidden: true, colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
      ] },
    ] },
    { ...reportTable, constraints: { region: 'centre' } },
    { type: 'view', layout: 'border', constraints: { region: 'bottom' }, components: [
      { type: 'view', layout: 'inline', spacing: 8, constraints: { region: 'left' }, components: [
        panelButton('查看映射', 'mappingPanel'),
        panelButton('计算说明', 'detailsPanel'),
      ] },
      { ...panelButton('导入数据…', 'importPanel'), constraints: { region: 'right' } },
    ] },
  ],
} as const satisfies ViewFor<'border'>;

const importPanel = {
  id: 'importPanel', hidden: true, type: 'view', layout: 'border', spacing: 12,
  components: [
    { type: 'view', layout: 'inline', direction: 'vertical', spacing: 12, constraints: { region: 'top' }, components: [
      label('导入账单', { font: { size: 16, weight: 'semibold' } }),
      label('请选择覆盖相同日期的 JT 收入及上游成本账单。报表日期不限制导入范围。', {
        colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap',
      }),
      importControls,
      label('尚未选择文件', { id: 'importFile', selectable: true, font: { size: 13 }, linebreak: 'truncatemiddle' }),
      { type: 'view', layout: 'stack', components: [
        label('将导入文件中的全部记录，已有记录自动跳过。', {
          id: 'importScope', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap',
        }),
        { id: 'importPeriodRow', hidden: true, type: 'view', layout: 'inline', spacing: 6, constraints: leftAligned, components: [
          label('替换账期'),
          { type: 'picker', id: 'importPeriod', selected: 'all', enabled: false,
            items: [{ text: '请先选择文件', value: 'all' }], accessibility: { label: '需要替换的 TYY 账期' } },
        ] },
      ] },
      label('选择来源和文件，校验通过后即可导入。', {
        id: 'importStatus', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap',
      }),
    ] },
    { type: 'view', layout: 'border', constraints: { region: 'bottom' }, components: [
      { ...panelButton('返回报表'), constraints: { region: 'left' } },
      { type: 'button', id: 'importConfirmButton', text: '导入账单', enabled: false,
        constraints: { region: 'right' }, events: [{ triggers: 'actioned', action: importActions }] },
    ] },
  ],
} as const satisfies ViewFor<'border'>;

const detailsPanel = {
  id: 'detailsPanel', hidden: true, type: 'view', layout: 'border', spacing: 12,
  components: [
    { type: 'view', layout: 'inline', direction: 'vertical', spacing: 12, constraints: { region: 'top' }, components: [
      label('计算说明', { font: { size: 16, weight: 'semibold' } }),
      label('毛利 = JT 净收入 − 已导入上游净成本。没有记录不代表导出数据完整。', { font: { size: 13 }, linebreak: 'wordwrap' }),
      label('已映射毛利：—', { id: 'mappedProfit', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
      label('ME：1 积分 = ¥0.0099，退款状态不影响成本。', { id: 'meCredits', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
      label('Bana：按人民币余额变动计算，正数退款冲减成本。', { colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
      label('XH：⚡1 = ¥1，仅 usage 计入成本，unfreeze 不参与计算。', { colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
    ] },
    { ...panelButton('返回报表'), constraints: { region: 'bottom', position: 'left' } },
  ],
} as const satisfies ViewFor<'border'>;

export const ui = {
  templates,
  variablesconfig: Object.fromEntries([...workflowDatabaseVariables, ...workflowMappingVariables].map(name => [name, { src: 'variable', scriptenv: true } as const])),
  variables: { import_ready: false, import_has_period: false, import_ready_file: '', import_submit_text: '导入账单' },
  iconpath: '../icon.png',
  window: {
    title: 'Jtokener 收入与成本',
    resizeable: false, fullscreenable: false,
    root: {
      // Hidden views retain layout space. Stack complete pages to give each
      // task the full content area while preserving report and import state.
      type: 'view', layout: 'stack', padding: 20,
      events: [{ triggers: 'launched', action: queryActions('today') }],
      components: [reportPage, mappingControls, importPanel, detailsPanel],
    },
  },
} as const satisfies SchemaAlfredUI;
