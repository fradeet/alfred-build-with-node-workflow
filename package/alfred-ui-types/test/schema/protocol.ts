import type {
  Accessibility, AlfredUI, BasicDataFilter, BasicDataProvider, Button, Checkbox, Colour, Component,
  ComponentBase, Confirmation, Constraints, DataView, Debug, DynamicAction, DynamicArgument,
  Event, EventTrigger, FileComponent, Font, Image, ImageView, Input, JSONValue, Label, Log,
  MarkdownArea, MenuItem, OpenDialogCommand, PasswordField, Picker, Progress, Pulse, PulseUpdate,
  Shortcut, TemplateComponent, TextArea, TextField, View, WebKitView, Window, WindowFunction,
} from 'alfred-ui-types/schema';

export const triggers = [
  'preload', 'launched', 'quit', 'actioned', 'changed', 'typingstopped', 'mousedown',
  'mouseup', 'clicked', 'doubleclicked',
] as const satisfies readonly EventTrigger[];

const confirm = {
  message: 'Remove the item?', iconpath: 'icon.png', informativetext: 'This removes it from the list.',
  confirmbuttontext: 'Remove', cancelbuttontext: 'Cancel',
} satisfies Confirmation;
const event = {
  triggers, confirm, action: [{ type: 'log', args: 'Clicked' }, '{var:nextAction}'],
} as const satisfies Event;
const shortcut = { shortcut: '⌘R', action: [{ type: 'function', src: 'browser', args: 'reload' }] } as const satisfies Shortcut;
const menu = {
  type: 'text', text: 'More', state: 'mixed', submenu: [{ type: 'separator', text: 'Ignored' }],
  action: { type: 'log', args: 'Also ignored when submenu is present' },
} as const satisfies MenuItem;
const accessibility = { label: 'Refresh', help: 'Refresh the data in the list.' } satisfies Accessibility;

const constraints = {
  region: 'centre', position: 'topright', stretch: 'horizontal',
  grid: { row: 1, col: 0, rowspan: 2, colspan: 3, rowweight: 0.5, colweight: 1 },
  insets: { top: 1, right: 2, bottom: 3, left: 4 }, size: { height: 0, width: 100 },
} satisfies Constraints;
const common = {
  id: 'my-component', constraints, events: [event], focus: true, hidden: false, opacity: 0.8,
  enabled: '{const:enabled}', tooltip: 'A tooltip', menu: [menu], shortcut: '⌘R', accessibility,
} as const satisfies ComponentBase;
const font = { size: 'ginormous', monospaced: 'digits', weight: 'semibold', width: 'compressed' } satisfies Font;
const image = { type: 'fileicon', src: 'app', size: { width: 24, height: 24 } } satisfies Image;
const colour: Colour = { dark: '#11223388', light: 'rgb(1, 2, 3)' };
const view = {
  type: 'view', layout: 'inline', direction: 'vertical', components: [], spacing: 2, padding: 4,
  cliptobounds: true, cornerradius: 8, appearance: 'dark', background: colour,
  border: { width: 1, colour: 'separatorColor' }, focusable: true, shortcuts: [shortcut],
  vetomovablebybackground: true,
} as const satisfies View;
const label = { type: 'label', text: 'Label', colour, font, selectable: true, linebreak: 'clip', textalign: 'natural' } satisfies Label;
const button = {
  ...common, type: 'button', text: 'Refresh', image, font: null, bordered: false,
  effect: 'glass', bordershape: 'circle', contenttintcolour: 'systemOrangeColor',
} satisfies Button;
const check = { type: 'checkbox', text: 'Check', checked: true } satisfies Checkbox;
const picker = {
  type: 'picker', bordered: true, bordershape: 'roundedrectangle', font,
  items: [{ type: 'item', text: 'One', value: 'one' }, { type: 'separator' }], selected: 'one',
} as const satisfies Picker;
const textField = {
  type: 'textfield', multiline: true, text: 'Initial', font, colour, bordered: false, background: null,
  textinsets: { horizontal: 2, vertical: 4 }, focusring: true, placeholdercolour: null,
  placeholder: 'Enter text', editable: true, selectable: true, linebreak: 'wrap',
} satisfies TextField;
const password = {
  type: 'passwordfield', font, colour: 'textColor', bordered: true,
  background: null, textinsets: { horizontal: 2, vertical: 4 }, focusring: true,
} satisfies PasswordField;
const area = {
  type: 'textarea', background: null, font, colour, bordertype: 'bezel', editable: false, selectable: true,
  behaviour: { mode: 'prepend', scroll: 'auto' }, autoadjustcontentinsets: true,
  text: 'Read me', textinsets: { vertical: 1 }, disableallsubstitutions: true,
} satisfies TextArea;
const markdown = {
  type: 'markdownarea', background: null, font, colour, linespacing: 1.1, lineheightmultiple: 1,
  paragraphspacing: 8, listspacing: 4, autoadjustcontentinsets: false, urischemes: ['https'],
  behaviour: { mode: 'replacelast', scroll: 'end' }, text: '# Heading', src: 'content.md',
} as const satisfies MarkdownArea;
const progress = {
  type: 'progress', style: 'round', thickness: 2, progress: 0.3, colour, background: null,
} satisfies Progress;
const imageView = {
  type: 'imageview', image, resize: 'fill', background: null, contenttintcolour: colour, cornerradius: 3,
} satisfies ImageView;
const filter = {
  type: 'basic', args: ['name.text', 'description.text'], match: '{value:input.text}',
  matchmode: 'wordmatchsequential', matchempty: false,
} as const satisfies BasicDataFilter;
const data = {
  type: 'basic', src: [{ uid: '1', 'name.text': 'One', other: { custom: ['value', null] } }], filter,
  modify: {
    insert: { position: 'after', uid: '1', autoselect: true, src: [{ 'name.text': 'Two' }] },
    replace: { autoselect: true, srcmap: { '1': { 'name.text': 'First' } } },
    delete: { autoselect: false, uids: ['first'] },
  },
} as const satisfies BasicDataProvider;
const dataView = {
  type: 'dataview', placeholder: 'Empty', cols: 3, padding: 4, spacing: 2, autoadjustcontentinsets: false,
  cell: { height: 64, root: label, init: { 'name.opacity': 1 }, selected: { 'name.opacity': 0.5 } },
  behaviour: { selection: { wrap: 'vertical', allowempty: true, hover: true } },
  data, select: '1', events: { triggers: 'changed', action: { type: 'log', args: '{data:uid}' } },
} as const satisfies DataView;
const web = { type: 'webkitview', src: 'https://example.com', text: '<p>Page</p>', openlinksexternally: '^https:' } satisfies WebKitView;
const file = { type: 'file', src: 'button.json', id: 'okbutton', constraints: { region: 'top' } } satisfies FileComponent;
const template = { type: 'template', src: 'mybutton', params: { text: 'Template' } } satisfies TemplateComponent;
const components = [view, label, button, check, picker, textField, password, area, markdown, progress,
  imageView, dataView, web, file, template] as const satisfies readonly Component[];

const window = {
  id: 'main', title: 'Example', blur: true, movablebybackground: true, level: 0, appearance: 'automatic',
  size: { width: 800, height: 600 }, minsize: { width: 200, height: 200 }, maxsize: { width: 900, height: 900 },
  borderless: false, closeable: true, minimisable: true, resizeable: true, fullscreenable: true,
  fullsizecontentview: true, frameautosave: true, titlevisibility: true, titlebarappearstransparent: true,
  toolbar: { type: 'unifiedcompact' }, padding: 4, cornerradius: 0, root: { components },
} as const satisfies Window;
const windowFunctions = ['close', 'zoom', 'minimise'] as const satisfies readonly WindowFunction[];
const log = { path: 'debug.log', level: 'debug', timestamp: true, colourful: true, console: true, internal: true } satisfies Log;
const debug = { colourful: true, reloadshortcut: '⌘R' } satisfies Debug;
const pulse = {
  src: 'pulse.js', args: ['{var:value}', 'label'], now: true, intervalmode: 'regular', interval: 1.5,
} as const satisfies Pulse;
const onlyDisable = { interval: 0 } satisfies PulseUpdate;
const dialog = {
  canchoosefiles: true, canchoosefolders: false, filetypes: ['public.image'], folder: '/tmp',
  prompt: 'Choose', message: 'Choose an image', multiselect: true, setvariable: 'selection',
  action: [{ type: 'log', args: ['{var:selection}'] }],
} as const satisfies OpenDialogCommand;
const dynamicArgument = 'run {value:self.text} {data:label}' satisfies DynamicArgument;
const dynamicAction = { type: '{param:actionKind}', src: 'run.js', args: dynamicArgument } satisfies DynamicAction;
const openRecord = { items: [true, { 'custom name': ['entry', 3, null] }] } as const satisfies JSONValue;

export const document = {
  window, bundleid: 'dev.example.alfred', variablesconfig: {
    search: { default: null, persist: false, scriptenv: true, src: 'args[0]' },
    inputs: { src: 'args' }, active: { src: 'variable', persist: true },
  },
  variables: { arbitrary: openRecord }, iconpath: 'icon.png', log, debug,
  templates: { mybutton: button }, colours: { accent: colour }, pulse,
} as const satisfies AlfredUI;

// @ts-expect-error no unknown EventTrigger.
const unknownTrigger: EventTrigger = 'pressed';
// @ts-expect-error event action is required.
const missingEventAction: Event = { triggers: 'changed' };
// @ts-expect-error Pulse startup requires src.
const missingPulseSource: Pulse = { interval: 2 };
// @ts-expect-error filter args is required even when match is empty.
const missingFilterArgs: BasicDataFilter = { match: '' };
// @ts-expect-error DataView filter boolean is not preprocessed.
const dynamicFilterBool: BasicDataFilter = { match: '', args: 'name', matchempty: '{var:enabled}' };
// @ts-expect-error plain JSON does not support BigInt.
const bigintValue: JSONValue = { count: 42n };
// @ts-expect-error a string composite cannot replace a boolean.
const compositeBoolean: Input<boolean> = 'flag: {var:enabled}';
// @ts-expect-error a getter is a dynamic placeholder unavailable for ordinary boolean preprocessing.
const getterBoolean: Input<boolean> = '{value:flag.checked}';

void [windowFunctions, onlyDisable, dialog, dynamicAction, unknownTrigger, missingEventAction,
  missingPulseSource, missingFilterArgs, dynamicFilterBool, bigintValue, compositeBoolean, getterBoolean];
