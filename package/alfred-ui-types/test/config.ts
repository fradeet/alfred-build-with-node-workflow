import type {
  Action, AlfredUI, Button, Component, ComponentUpdate, DataView, Font,
  Image, Input, JSONActions, JSONValue, LayoutProperties, MenuItem,
  PasswordField, PreprocessingPlaceholder, SheetCommand, VariableConfig, Window,
  DynamicAction, DynamicComponent, Colour,
} from 'alfred-ui-types/schema';
import type { ReferencedAlfredUI } from 'alfred-ui-types';

// SF Symbols Browser 示例中的深浅色背景。
const adaptiveColour = { dark: '#00000077', light: '#ffffff77' } as const satisfies Colour;
const adaptiveView = { type: 'view', background: adaptiveColour } satisfies Component;
// @ts-expect-error 两种外观的颜色均须为字符串。
const invalidAdaptiveColour: Colour = { dark: 42, light: '#ffffff77' };

// 完整的作者配置：只读数组、组件判别、内联模板、数据源和事件互相嵌套。
export const ui = {
  bundleid: 'dev.example.typed-ui',
  variablesconfig: {
    category: { default: 'all', persist: true },
    query: { src: 'args[0]', scriptenv: true },
    external: { src: 'variable' },
  },
  variables: { category: 'all', options: { compact: true }, selection: null },
  colours: { accent: '#ff9900' },
  templates: {
    actionButton: { type: 'button', text: '{param:title}' },
  },
  log: { level: 'warning', internal: true },
  debug: { reloadshortcut: '⌘R' },
  pulse: { src: 'scripts/pulse.js', interval: 1, args: ['{var:category}'] },
  window: {
    title: 'Typed UI',
    size: { width: 800, height: 600 },
    toolbar: { type: 'unifiedcompact' },
    root: {
      type: 'view',
      layout: 'border',
      spacing: 8,
      accessibility: { label: 'Library' },
      shortcuts: [{ shortcut: '⌘R', action: { type: 'script', src: './scripts/refresh.js' } }],
      components: [
        {
          type: 'textfield',
          id: 'search',
          constraints: { region: 'top' },
          events: {
            triggers: 'changed',
            action: { type: 'function', src: 'results', args: 'filterdata' },
          },
        },
        {
          type: 'dataview',
          id: 'results',
          constraints: { region: 'centre' },
          cell: {
            height: 48,
            root: { id: 'title', type: 'label' },
            init: { 'title.colour': 'labelColor' },
            selected: { 'title.colour': 'alfredSelectedResultTextColor' },
          },
          data: {
            type: 'basic',
            src: [{ uid: 'first', 'title.text': 'First result' }],
            filter: { args: 'title.text', match: '{value:search.text}' },
          },
          behaviour: { selection: { wrap: 'vertical', allowempty: true } },
        },
        {
          type: 'template',
          src: 'actionButton',
          params: { title: 'Done' },
          constraints: { region: 'bottom' },
        },
      ],
    },
  },
} as const satisfies AlfredUI;

ui satisfies ReferencedAlfredUI<typeof ui>;

// satisfies 仍保留具体字面量和只读 tuple，供使用方推导和序列化。
const inferredID: 'results' = ui.window.root.components[1].id;
const inferredLayout: 'border' = ui.window.root.layout;
const json: string = JSON.stringify(ui);

const defaults: AlfredUI = { window: { root: {} } };
const emptyFormCell: Component = { constraints: { insets: { top: 12 } } };
const layouts: LayoutProperties[] = [
  {}, { layout: 'stack' }, { layout: 'border' }, { layout: 'form' },
  { layout: 'inline', direction: 'vertical' },
  { layout: 'grid', rows: 2, cols: 3 }, { layout: 'flex', rows: 3, cols: 4 },
  { layout: '{var:layout}', rows: '{var:rows}' },
];

const components = [
  { type: 'label', text: 'Title', font: { size: 24 }, linebreak: 'wordwrap', colour: null },
  { type: 'button', text: 'Refresh', image: null, effect: 'glass', bordershape: 'circle' },
  { type: 'checkbox', checked: '{var:checked}' },
  { type: 'picker', items: [{ text: 'One', value: 'one' }, { type: 'separator' }], selected: 'one' },
  { type: 'textfield', linebreak: 'wrap', textinsets: { vertical: 4 }, placeholdercolour: null },
  { type: 'passwordfield', colour: 'textColor' },
  { type: 'textarea', text: 'Log', behaviour: { mode: 'append', scroll: 'end' } },
  { type: 'markdownarea', text: '# Title', src: './text.md', urischemes: ['https', 'mailto'] },
  { type: 'progress', progress: 0.5, style: 'round', colour: 'accent' },
  { type: 'imageview', image: { type: 'symbol', src: 'face.smiling' }, resize: 'centre' },
  { type: 'dataview', data: { src: [] }, cell: { root: '{file:cell.json}' } },
  { type: 'webkitview', src: 'https://example.com', openlinksexternally: '^https://external\\.' },
  { type: 'file', src: 'components/button.json', id: 'external' },
  { type: 'template', src: 'named', params: { text: 'Hello', enabled: true } },
] as const satisfies readonly Component[];

const placeholderValues: Input<Font>[] = [
  '{var:font}', '{const:font}', '{file:font.json}', '{fileraw:font.json}', '{param:font}',
  { size: '{var:size}', monospaced: 'digits' },
];
const placeholder: PreprocessingPlaceholder = '{var:state}';
const externalUI: AlfredUI = { window: '{file:window.json}' };
const templateBoolean: Button = { type: 'button', bordered: '{param:bordered}' };
const dynamicComponent: DynamicComponent = { type: '{var:componentKind}', text: 'Hello' };
const dynamicAction: DynamicAction = { type: '{param:actionKind}', src: './script.js' };
const dynamicInUnion: Component = dynamicComponent;
const composedComponent: Component = { type: 'text{var:inputKind}' };
const composedEnum: Component = { type: 'imageview', resize: 'f{var:resizeSuffix}' };
const menu: MenuItem[] = [
  { text: 'Open', action: { type: 'json', src: { open: { type: 'url', src: 'https://example.com' } } } },
  { type: 'separator' },
  { text: 'More', submenu: [{ text: 'Selected', state: 'on' }] },
];

// 类型收窄仍能区分动作的 src 类型。
function scriptSource(action: Action): string | undefined {
  if (action.type === 'script') return action.src;
  return undefined;
}

function buttonText(component: Component): Input<string> | undefined {
  if (component.type === 'button') return component.text;
  return undefined;
}

// 初始化与更新分离：只修改现有数据时无需重新提供 src。
const changes: ComponentUpdate[] = [
  { text: 'Updated', colour: null },
  { linebreak: 'wordwrap' },
  { linebreak: 'wrap' },
  { bordershape: 'circle' },
  { behaviour: { mode: 'append', scroll: 'auto' } },
  { behaviour: { selection: { allowempty: true } } },
  { data: { modify: { delete: { uids: ['first'] } } } },
];

// 常见误用必须被拒绝。
// @ts-expect-error 顶层配置必须提供窗口。
const noWindow: AlfredUI = {};
// @ts-expect-error 窗口必须提供根组件。
const noRoot: Window = { title: 'Missing root' };
// @ts-expect-error 不支持未知组件种类。
const invalidComponent: Component = { type: 'slider' };
// @ts-expect-error 拒绝拼错的属性。
const misspelled: Button = { type: 'button', texxt: 'Hello' };
// @ts-expect-error 普通字符串不能替代布尔值。
const invalidBoolean: Button = { type: 'button', bordered: 'yes' };
// @ts-expect-error null 不是 bordered 的合法值。
const invalidNull: Button = { type: 'button', bordered: null };
// @ts-expect-error 复合占位符产生字符串，不能替代布尔值。
const composedBoolean: Button = { type: 'button', bordered: 'prefix{var:hasBorder}' };
// @ts-expect-error 图片源必填。
const missingImageSource: Image = { type: 'symbol' };
// @ts-expect-error picker 不支持 circle 边框。
const pickerCircle: Component = { type: 'picker', bordershape: 'circle' };
// @ts-expect-error rows 只属于 grid / flex。
const inlineRows: Component = { type: 'view', layout: 'inline', rows: 3 };
// @ts-expect-error dataview 初始化必须提供数据源。
const noData: DataView = { type: 'dataview' };
// @ts-expect-error 数据源初始化必须提供 src，增量更新才允许省略。
const noDataSource: DataView = { type: 'dataview', data: { type: 'basic' } };
// @ts-expect-error 密码文本仅为 getter，不在初始化时预填。
const presetPassword: PasswordField = { type: 'passwordfield', text: 'secret' };
// @ts-expect-error 布尔字段不能使用动态 UI getter，它不是预处理占位符。
const earlyGetter: Button = { type: 'button', bordered: '{value:checkbox.checked}' };
// @ts-expect-error 启动参数索引必须使用整数格式。
const fractionalIndex: VariableConfig = { src: 'args[1.5]' };
// @ts-expect-error undefined 不能出现在 JSON 数据中。
const undefinedJSON: JSONValue = { missing: undefined };
// @ts-expect-error 函数不是 JSON 数据。
const functionJSON: JSONValue = { run: () => 'text' };
// @ts-expect-error 不允许用 update 改变组件种类，应该使用 replace。
const updateType: ComponentUpdate = { type: 'label' };
// @ts-expect-error 更新不应接受未知的属性名。
const invalidUpdate: ComponentUpdate = { colourr: 'red' };
// @ts-expect-error 关闭 Escape 且没有 ID 的 sheet 无法正常关闭。
const uncloseableSheet: SheetCommand = { root: {}, closeonescape: false };
// @ts-expect-error 精确可选属性不接受显式 undefined。
const explicitUndefined: Button = { type: 'button', text: undefined };

void [inferredID, inferredLayout, json, defaults, emptyFormCell, layouts, components,
  placeholderValues, placeholder, externalUI, templateBoolean, menu, scriptSource,
  buttonText, dynamicComponent, dynamicAction, dynamicInUnion,
  composedComponent, composedEnum, composedBoolean,
  changes, noWindow, noRoot, invalidComponent, misspelled, invalidBoolean, invalidNull,
  missingImageSource, pickerCircle, inlineRows, noData, noDataSource, presetPassword,
  earlyGetter, fractionalIndex, undefinedJSON, functionJSON, updateType, invalidUpdate,
  uncloseableSheet, explicitUndefined];
