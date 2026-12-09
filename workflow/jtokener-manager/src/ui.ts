import type { Action, ChildConstraints, Label, SchemaAlfredUI, ViewFor } from 'alfred-ui-types/schema';
import { importStarted, loading } from './feedback.ts';
import type { Preset } from './dates.ts';
import { workflowDatabaseVariables } from './config.ts';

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
    label('Import channel'),
    {
      type: 'picker', id: 'importChannel', selected: 'jt',
      items: [{ text: 'JT', value: 'jt' }, { text: 'MYU', value: 'myu' }, { text: 'ME', value: 'me' }],
      accessibility: { label: 'CSV channel' },
    },
    {
      type: 'button', id: 'importButton', text: 'Import CSV…',
      events: [{ triggers: 'actioned', action: {
        type: 'json', src: { opendialog: {
          canchoosefiles: true, canchoosefolders: false, multiselect: false,
          filetypes: ['public.comma-separated-values-text'],
          message: 'Select the billing CSV for the selected channel. Existing records will be skipped.',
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
      constraints: { size: { width: 140 } },
      accessibility: { label: 'Start date', help: 'Enter the first date as YYYY-MM-DD.' },
      events: [{ triggers: 'actioned', action: queryActions() }],
    },
    label('To'),
    {
      id: 'endDate', type: 'textfield', placeholder: 'YYYY-MM-DD',
      constraints: { size: { width: 140 } },
      accessibility: { label: 'End date', help: 'Enter the last included date as YYYY-MM-DD.' },
      events: [{ triggers: 'actioned', action: queryActions() }],
    },
    {
      id: 'queryButton', type: 'button', text: 'Query', shortcut: '⌘R',
      events: [{ triggers: 'actioned', action: queryActions() }],
    },
  ],
} as const satisfies ViewFor<'inline'>;

const presetButtons = {
  type: 'view', layout: 'inline', spacing: 8,
  components: ([
    ['today', 'Today'], ['yesterday', 'Yesterday'], ['last7days', 'Last 7 days'], ['month', 'This month'],
  ] as const).map(([preset, text]) => ({
    type: 'button', id: `${preset}Button`, text,
    events: [{ triggers: 'actioned', action: queryActions(preset) }],
  })),
} as const satisfies ViewFor<'inline'>;

function channelCell(channel: 'jt' | 'myu' | 'me'): ViewFor<'inline'> {
  return {
    type: 'view', layout: 'inline', direction: 'vertical', spacing: 4,
    components: [
      label(channel.toUpperCase(), { font: { size: 17, weight: 'semibold' } }),
      label('—', { id: `${channel}_records`, colour: 'secondaryLabelColor', font: { size: 12 } }),
    ],
  };
}

type TableCell = (Label | ViewFor<'inline'>) & { constraints: ChildConstraints<'flex'> };
const tableComponents: TableCell[] = [
  ...['Channel', 'Consumption', 'Refunds / reversals', 'Net spending'].map((text, col): TableCell => ({ ...label(text, {
    font: { size: 12, weight: 'semibold' }, colour: 'secondaryLabelColor',
    textalign: col === 0 ? 'left' : 'right',
  }), constraints: { grid: { row: 0, col, colweight: 1 } } })),
];
for (const [index, channel] of (['jt', 'myu', 'me'] as const).entries()) {
  tableComponents.push({ ...channelCell(channel), constraints: { grid: { row: index + 1, col: 0, colweight: 1 } } });
  for (const [column, field] of ['consumed', 'refunded', 'net'].entries()) {
    tableComponents.push({ ...label('—', {
      id: `${channel}_${field}`, textalign: 'right', selectable: true,
      font: { size: 17, weight: field === 'net' ? 'semibold' : 'regular', monospaced: 'digits' },
    }), constraints: { grid: { row: index + 1, col: column + 1, colweight: 1 } } });
  }
}

export const ui = {
  variablesconfig: Object.fromEntries(workflowDatabaseVariables.map(name => [name, { src: 'variable', scriptenv: true } as const])),
  iconpath: '../icon.png',
  window: {
    title: 'Jtokener Spending',
    size: { width: 940, height: 710 },
    minsize: { width: 900, height: 680 },
    root: {
      type: 'view', layout: 'border', padding: 24, spacing: 20,
      events: [{ triggers: 'launched', action: queryActions('today') }],
      components: [
        {
          type: 'view', layout: 'inline', direction: 'vertical', spacing: 12,
          constraints: { region: 'top' },
          components: [
            label('Channel spending', { font: { size: 24, weight: 'bold' } }),
            dateControls, presetButtons,
            label('Dates use Asia/Shanghai · End date included', { colour: 'secondaryLabelColor', font: { size: 12 } }),
            {
              type: 'view', layout: 'inline', direction: 'vertical', spacing: 4,
              padding: 16, cornerradius: 10,
              background: { light: '#00000008', dark: '#ffffff0d' },
              components: [
                label('Total net spending', { colour: 'secondaryLabelColor' }),
                label('—', { id: 'totalAmount', selectable: true, font: { size: 32, weight: 'bold', monospaced: 'digits' } }),
                label('Loading…', { id: 'resultRange', colour: 'secondaryLabelColor', font: { size: 12 } }),
              ],
            },
          ],
        },
        {
          type: 'view', layout: 'flex', rows: 4, cols: 4, spacing: 14,
          constraints: { region: 'centre' }, components: tableComponents,
        },
        {
          type: 'view', layout: 'inline', direction: 'vertical', spacing: 8,
          constraints: { region: 'bottom' },
          components: [
            importControls,
            label('Choose a channel, then select its CSV file to import.', {
              id: 'importStatus', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap',
            }),
            label('ME: 1 credit = ¥0.0099. Refund status does not change spending.', {
              id: 'meCredits', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap',
            }),
            label('Loading…', { id: 'status', colour: 'secondaryLabelColor', font: { size: 12 }, linebreak: 'wordwrap' }),
          ],
        },
      ],
    },
  },
} as const satisfies SchemaAlfredUI;
