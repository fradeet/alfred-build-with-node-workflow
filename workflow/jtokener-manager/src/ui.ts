import type { Action, ChildConstraints, Label, SchemaAlfredUI, ViewFor } from 'alfred-ui-types/schema';
import { importStarted, loading, mappingStarted } from './feedback.ts';
import type { Preset } from './dates.ts';
import { workflowDatabaseVariables, workflowMappingVariables } from './config.ts';

export function queryActions(preset?: Preset): readonly Action[] {
  return [
    { type: 'json', src: loading() },
    {
      type: 'script', src: 'scripts/ui.mjs', async: true,
      args: ['billing', 'summary', '--output-format', 'ui',
        ...(preset ? ['--preset', preset] : ['--start', '{value:startDate.text}', '--end', '{value:endDate.text}'])],
    },
  ];
}
const label = (text: string, extra: Partial<Label> = {}): Label => ({ type: 'label', text, ...extra });
export const importActions = [
  { type: 'json', src: importStarted() },
  {
    type: 'script', src: 'scripts/ui.mjs', async: true,
    args: ['billing', 'import', '--output-format', 'ui', '--channel', '{value:importChannel.selected.value}',
      '--file', '{var:import_file}', '--start', '{value:startDate.text}', '--end', '{value:endDate.text}'],
  },
] as const satisfies readonly Action[];

const importControls = {
  type: 'view', layout: 'inline', spacing: 10,
  components: [
    label('CSV source'),
    {
      type: 'picker', id: 'importChannel', selected: 'jt',
      items: [{ text: 'JT revenue', value: 'jt' }, { text: 'MYU cost', value: 'myu' }, { text: 'ME cost', value: 'me' }],
      accessibility: { label: 'CSV source' },
    },
    {
      type: 'button', id: 'importButton', text: 'Import CSV…',
      events: [{ triggers: 'actioned', action: {
        type: 'json', src: { opendialog: {
          canchoosefiles: true, canchoosefolders: false, multiselect: false,
          filetypes: ['public.comma-separated-values-text'],
          message: 'Select the billing CSV for the selected source. Existing records will be skipped.',
          prompt: 'Import', setvariable: 'import_file', action: importActions,
        } },
      } }],
    },
  ],
} as const satisfies ViewFor<'inline'>;
const dateControls = {
  type: 'view', layout: 'inline', spacing: 10,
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
  type: 'view', layout: 'inline', spacing: 8,
  components: ([['today', 'Today'], ['yesterday', 'Yesterday'], ['last7days', 'Last 7 days'], ['month', 'This month']] as const)
    .map(([preset, text]) => ({ type: 'button', id: `${preset}Button`, text, events: [{ triggers: 'actioned', action: queryActions(preset) }] })),
} as const satisfies ViewFor<'inline'>;

const mappingControls = {
  type: 'view', layout: 'inline', direction: 'vertical', spacing: 8,
  components: [
    label('JT channel mappings', { font: { size: 16, weight: 'semibold' } }),
    {
      type: 'view', layout: 'inline', spacing: 8,
      components: [
        {
          type: 'picker', id: 'mappingChannel', selected: '__select__',
          items: [{ text: 'Select a JT channel…', value: '__select__' }],
          constraints: { size: { width: 430 } }, accessibility: { label: 'JT channel and its current upstream mapping' },
        },
        ...([['myu', 'Assign to MYU', 'mapMyuButton'], ['me', 'Assign to ME', 'mapMeButton'], ['unmapped', 'Unmap', 'unmapButton']] as const)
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
    label('All imported dates · Exact channel names · Multiple JT channels can share one upstream.', {
      id: 'mappingStatus', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap',
    }),
  ],
} as const satisfies ViewFor<'inline'>;

type TableCell = (Label | ViewFor<'inline'>) & { constraints: ChildConstraints<'flex'> };
const tableComponents: TableCell[] = ['Upstream', 'JT net revenue', 'Net cost', 'Gross profit'].map((text, col) => ({
  ...label(text, { font: { size: 12, weight: 'semibold' }, colour: 'secondaryLabelColor', textalign: col === 0 ? 'left' : 'right' }),
  constraints: { grid: { row: 0, col, colweight: col === 0 ? 2 : 1 } },
}));
for (const [index, channel] of (['myu', 'me', 'unmapped'] as const).entries()) {
  tableComponents.push({
    type: 'view', layout: 'inline', direction: 'vertical', spacing: 4,
    constraints: { grid: { row: index + 1, col: 0, colweight: 2 } },
    components: [label(channel === 'unmapped' ? 'Unmapped' : channel.toUpperCase(), { font: { size: 17, weight: 'semibold' } }),
      label('—', { id: `${channel}_records`, colour: 'secondaryLabelColor', font: { size: 11 }, linebreak: 'wordwrap' })],
  });
  for (const [column, field] of ['revenue', 'cost', 'profit'].entries()) {
    tableComponents.push({ ...label('—', {
      id: `${channel}_${field}`, textalign: 'right', selectable: true,
      font: { size: 17, weight: field === 'profit' ? 'semibold' : 'regular', monospaced: 'digits' },
    }), constraints: { grid: { row: index + 1, col: column + 1, colweight: 1 } } });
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
        label('—', { id, selectable: true, font: { size: 24, weight: 'bold', monospaced: 'digits' } })],
    })),
} as const satisfies ViewFor<'flex'>;

export const ui = {
  variablesconfig: Object.fromEntries([...workflowDatabaseVariables, ...workflowMappingVariables].map(name => [name, { src: 'variable', scriptenv: true } as const])),
  iconpath: '../icon.png',
  window: {
    title: 'Jtokener Revenue & Costs', size: { width: 1040, height: 820 }, minsize: { width: 1000, height: 780 },
    root: {
      type: 'view', layout: 'border', padding: 24, spacing: 20,
      events: [{ triggers: 'launched', action: queryActions('today') }],
      components: [
        { type: 'view', layout: 'inline', direction: 'vertical', spacing: 12, constraints: { region: 'top' },
          components: [label('Revenue, costs & gross profit', { font: { size: 24, weight: 'bold' } }),
            dateControls, presetButtons, totals,
            label('Loading…', { id: 'resultRange', colour: 'secondaryLabelColor', font: { size: 12 } })] },
        { type: 'view', layout: 'flex', rows: 4, cols: 4, spacing: 14, constraints: { region: 'centre' }, components: tableComponents },
        { type: 'view', layout: 'inline', direction: 'vertical', spacing: 10, constraints: { region: 'bottom' }, components: [
          label('Mapped gross profit: —', { id: 'mappedProfit', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
          mappingControls, importControls,
          label('Import JT revenue and upstream cost CSVs covering the same date range.', { id: 'importStatus', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
          label('ME: 1 credit = ¥0.0099. Refund status does not change cost.', { id: 'meCredits', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
          label('Loading…', { id: 'status', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
        ] },
      ],
    },
  },
} as const satisfies SchemaAlfredUI;
