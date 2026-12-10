import type { Action, ChildConstraints, JSONActions, Label, SchemaAlfredUI, ViewFor } from 'alfred-ui-types/schema';
import { importStarted, loading, mappingStarted, csvInspectStarted, csvSourceChanged } from './feedback.ts';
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
const panelIds = ['mappingPanel', 'importPanel', 'detailsPanel'] as const;
function showPanel(panel?: typeof panelIds[number]): JSONActions {
  return { update: { ids: Object.fromEntries(panelIds.map(id => [id, { hidden: id !== panel }])) } };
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
    label('CSV source'),
    {
      type: 'picker', id: 'importChannel', selected: 'jt',
      items: [{ text: 'JT revenue', value: 'jt' }, { text: 'MYU cost', value: 'myu' }, { text: 'ME cost', value: 'me' }, { text: 'TYY cost', value: 'tyy' }],
      accessibility: { label: 'CSV source' },
      events: [{ triggers: 'changed', action: { type: 'json', src: csvSourceChanged() } }],
    },
    {
      type: 'button', id: 'importButton', text: 'Select CSV…',
      events: [{ triggers: 'actioned', action: {
        type: 'json', src: { opendialog: {
          canchoosefiles: true, canchoosefolders: false, multiselect: false,
          filetypes: ['public.comma-separated-values-text'],
          message: 'Select the billing CSV to read available billing periods before importing.',
          prompt: 'Select', setvariable: 'import_file', action: [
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
    label('From'),
    {
      id: 'startDate', type: 'textfield', placeholder: 'YYYY-MM-DD', focus: true,
      constraints: { size: { width: 140 } }, accessibility: { label: 'Start date' },
      events: [{ triggers: 'actioned', action: queryActions() }],
    },
    label('To'),
    {
      id: 'endDate', type: 'textfield', placeholder: 'YYYY-MM-DD',
      constraints: { size: { width: 140 } }, accessibility: { label: 'End date, included' },
      events: [{ triggers: 'actioned', action: queryActions() }],
    },
    { id: 'queryButton', type: 'button', text: 'Query', shortcut: '⌘R', events: [{ triggers: 'actioned', action: queryActions() }] },
  ],
} as const satisfies ViewFor<'inline'>;
const presetButtons = {
  type: 'view', layout: 'inline', spacing: 8, constraints: leftAligned,
  components: ([['today', 'Today'], ['yesterday', 'Yesterday'], ['last7days', 'Last 7 days'], ['month', 'This month']] as const)
    .map(([preset, text]) => ({
      type: 'view', id: `${preset}Selection`, layout: 'inline', padding: 3, cornerradius: 7,
      components: [{
        type: 'button', id: `${preset}Button`, text, bordered: false,
        events: [{ triggers: 'actioned', action: queryActions(preset) }],
      }],
    })),
} as const satisfies ViewFor<'inline'>;

const mappingControls = {
  id: 'mappingPanel', hidden: true, type: 'view', layout: 'inline', direction: 'vertical', spacing: 8, padding: 12,
  background: { light: '#00000005', dark: '#ffffff08' }, cornerradius: 8,
  components: [
    label('JT channel mappings', { font: { size: 16, weight: 'semibold' } }),
    {
      type: 'view', layout: 'inline', spacing: 8, constraints: leftAligned,
      components: [
        {
          type: 'picker', id: 'mappingChannel', selected: '__select__',
          items: [{ text: 'Select a JT channel…', value: '__select__' }],
          constraints: { size: { width: 320 } }, accessibility: { label: 'JT channel and its current upstream mapping' },
        },
        ...([['myu', 'Assign to MYU', 'mapMyuButton'], ['me', 'Assign to ME', 'mapMeButton'], ['tyy', 'Assign to TYY', 'mapTyyButton'], ['unmapped', 'Unmap', 'unmapButton']] as const)
          .map(([upstream, text, id]) => ({
            type: 'button', id, text, events: [{ triggers: 'actioned', action: [
              { type: 'json', src: mappingStarted() },
              { type: 'script', src: 'scripts/ui.mjs', async: true,
                args: ['billing', 'mapping', 'set', '--jt-channel', '{value:mappingChannel.selected.value}', '--upstream', upstream,
                  '--start', '{value:startDate.text}', '--end', '{value:endDate.text}', '--output-format', 'ui'] },
            ] }],
          } as const)),
      ],
    },
    label('All imported dates · Matched by channel ID (#number) · Names without IDs use exact matching.', {
      id: 'mappingStatus', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap',
    }),
    { ...panelButton('Done'), constraints: leftAligned },
  ],
} as const satisfies ViewFor<'inline'>;

type TableCell = (Label | ViewFor<'inline'>) & { constraints: ChildConstraints<'flex'> };
const tableComponents: TableCell[] = ['Upstream', 'JT net revenue', 'Net cost', 'Gross profit'].map((text, col) => ({
  ...label(text, { font: { size: 12, weight: 'semibold' }, colour: 'secondaryLabelColor', textalign: col === 0 ? 'left' : 'right' }),
  constraints: { grid: { row: 0, col, colweight: col === 0 ? 1 : 0.6 } },
}));
for (const [index, channel] of (['myu', 'me', 'tyy', 'unmapped'] as const).entries()) {
  tableComponents.push({
    type: 'view', layout: 'inline', direction: 'vertical', spacing: 4,
    constraints: { grid: { row: (index + 1) * 2, col: 0, colweight: 1 } },
    components: [label(channel === 'unmapped' ? 'Unmapped' : channel.toUpperCase(), { id: `${channel}_name`, colour: channel === 'unmapped' ? 'systemOrangeColor' : 'labelColor', font: { size: 15, weight: 'semibold' } }),
      label('—', { id: `${channel}_records`, colour: 'secondaryLabelColor', font: { size: 11 }, linebreak: 'wordwrap' })],
  });
  for (const [column, field] of ['revenue', 'cost', 'profit'].entries()) {
    tableComponents.push({ ...label('—', {
      id: `${channel}_${field}`, textalign: 'right', selectable: true,
      font: { size: 17, weight: field === 'profit' ? 'semibold' : 'regular', monospaced: 'digits' },
    }), constraints: { grid: { row: (index + 1) * 2, col: column + 1, colweight: 0.6 } } });
  }
}
const totals = {
  type: 'view', layout: 'flex', rows: 1, cols: 3, spacing: 16, padding: 16, cornerradius: 10,
  background: { light: '#00000008', dark: '#ffffff0d' },
  components: ([['JT net revenue', 'totalAmount'], ['Imported net cost', 'costAmount'], ['Overall gross profit', 'profitAmount']] as const)
    .map(([title, id], col) => ({
      type: 'view', layout: 'inline', direction: 'vertical', spacing: 6,
      constraints: { grid: { row: 0, col, colweight: 1 } },
      components: [label(title, { colour: 'secondaryLabelColor', font: { size: 12 } }),
        label('—', { id, selectable: true, font: { size: 24, weight: 'bold', monospaced: 'digits' } }),
        label('—', { id: `${id}Hint`, colour: 'secondaryLabelColor', font: { size: 11 }, linebreak: 'wordwrap' })],
    })),
} as const satisfies ViewFor<'flex'>;

const reportTable = {
  type: 'view', layout: 'flex', rows: 9, cols: 4, spacing: 10,
  constraints: { size: { height: 266 } },
  components: [
    ...tableComponents,
    ...[1, 3, 5, 7].map(row => ({
      type: 'view', background: 'separatorColor', constraints: {
        size: { height: 1 }, grid: { row, col: 0, colspan: 4 },
      },
    } as const)),
  ],
} as const satisfies ViewFor<'flex'>;

export const ui = {
  variablesconfig: Object.fromEntries([...workflowDatabaseVariables, ...workflowMappingVariables].map(name => [name, { src: 'variable', scriptenv: true } as const])),
  iconpath: '../icon.png',
  window: {
    title: 'Jtokener Revenue & Costs', size: { width: 1000, height: 920 }, minsize: { width: 960, height: 900 },
    root: {
      type: 'view', layout: 'inline', direction: 'vertical', padding: 20, spacing: 12,
      events: [{ triggers: 'launched', action: queryActions('today') }],
      components: [
        label('Revenue & costs', { font: { size: 22, weight: 'bold' } }),
        { type: 'view', layout: 'inline', direction: 'vertical', spacing: 8,
          components: [dateControls, presetButtons,
            label('Loading…', { id: 'resultRange', colour: 'secondaryLabelColor', font: { size: 11 } })] },
        totals,
        { type: 'view', layout: 'border', spacing: 12, components: [
          { ...label('Loading…', { id: 'status', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }), constraints: { region: 'centre' } },
          { ...panelButton('Resolve mappings…', 'mappingPanel'), id: 'resolveMappingsButton', hidden: true, constraints: { region: 'right' } },
        ] },
        reportTable,
        { type: 'view', layout: 'inline', spacing: 8, constraints: leftAligned, components: [
          panelButton('Manage mappings…', 'mappingPanel'),
          panelButton('Import data…', 'importPanel'),
          panelButton('Calculation details', 'detailsPanel'),
        ] },
        // Hidden views retain their layout space in Alfred UI. Stack the panels
        // so they share one area and preserve selections and operation feedback.
        { type: 'view', layout: 'stack', constraints: { size: { height: 200 } }, components: [
          mappingControls,
          { id: 'importPanel', hidden: true, type: 'view', layout: 'inline', direction: 'vertical', spacing: 10, padding: 12,
            background: { light: '#00000005', dark: '#ffffff08' }, cornerradius: 8,
            components: [
              importControls,
              { type: 'view', layout: 'inline', spacing: 10, constraints: leftAligned, components: [
                label('Billing period'),
                { type: 'picker', id: 'importPeriod', selected: 'all',
                  items: [{ text: 'Select a CSV first', value: 'all' }], accessibility: { label: 'TYY billing period to replace' } },
                { type: 'button', id: 'importConfirmButton', text: 'Import',
                  events: [{ triggers: 'actioned', action: importActions }] },
              ] },
              label('Import JT revenue and upstream cost CSVs covering the same date range.', { id: 'importStatus', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
              { ...panelButton('Done'), constraints: leftAligned },
            ] },
          { id: 'detailsPanel', hidden: true, type: 'view', layout: 'inline', direction: 'vertical', spacing: 8, padding: 12,
            background: { light: '#00000005', dark: '#ffffff08' }, cornerradius: 8,
            components: [
              label('Calculation details', { font: { size: 15, weight: 'semibold' } }),
              label('Mapped gross profit: —', { id: 'mappedProfit', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
              label('ME: 1 credit = ¥0.0099. Refund status does not change cost.', { id: 'meCredits', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
              label('Gross profit = JT net revenue − imported upstream net cost. No records does not confirm that an export is complete.', { colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
              { ...panelButton('Done'), constraints: leftAligned },
            ] },
        ] },
      ],
    },
  },
} as const satisfies SchemaAlfredUI;
