import type {
  Component, ComponentKind, ComponentConfigFor, ComponentGettersFor,
  ComponentUpdateFor, ComponentFunctionsFor, ComponentTriggersFor,
  TemplateParameterNames, TemplateParameters, TemplateReference, PickerFor,
  ContextualComponent, ContextualAlfredUI,
} from 'alfred-ui-types';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;

// 元信息覆盖所有静态种类，并复用已有协议定义。
type StaticKinds = Exclude<NonNullable<Component['type']>, import('alfred-ui-types').PreprocessingText>;
type Coverage = Assert<Equal<ComponentKind, StaticKinds>>;
type Configs = Assert<ComponentConfigFor<ComponentKind> extends Component ? true : false>;
const text: ComponentGettersFor<'textfield'>['text'] = 'new text';
const checked: ComponentGettersFor<'checkbox'>['checked'] = true;
const password: ComponentGettersFor<'passwordfield'> = { text: 'typed by user' };
const selection: ComponentGettersFor<'picker'> = { selected: { text: 'Apple', value: 'apple' } };
// @ts-expect-error getter 类型与 setter 类型不同。
const wrongSelection: ComponentGettersFor<'picker'> = { selected: 'apple' };
// @ts-expect-error 配置字段不自动变成 getter。
type BackgroundGetter = ComponentGettersFor<'label'>['background'];
// @ts-expect-error Markdown text 未被文档标记为 getter。
type MarkdownGetter = ComponentGettersFor<'markdownarea'>['text'];
const update: ComponentUpdateFor<'checkbox'> = { checked: false, text: 'Changed' };
const dataUpdate: ComponentUpdateFor<'dataview'> = { data: { modify: { delete: { uids: ['old'] } } } };
// @ts-expect-error 更新不暴露组件身份字段。
const updateID: ComponentUpdateFor<'checkbox'> = { id: 'new' };
// @ts-expect-error 更新按具体组件筛选字段。
const wrongUpdate: ComponentUpdateFor<'label'> = { checked: true };
// @ts-expect-error 文本行为不能混入 DataView 的 selection 行为。
const wrongBehaviour: ComponentUpdateFor<'textarea'> = { behaviour: { selection: { allowempty: true } } };
const fn: ComponentFunctionsFor<'picker'> = 'selectnext';
// @ts-expect-error picker 不支持 DataView 函数。
const wrongFunction: ComponentFunctionsFor<'picker'> = 'filterdata';
const buttonTrigger: ComponentTriggersFor<'button'> = 'mousedown';
const unconfirmedTrigger: ComponentTriggersFor<'passwordfield'> = 'actioned';

const templates = {
  soundbutton: {
    type: 'button', text: '{param:soundname}',
    events: [{ triggers: 'actioned', action: {
      type: 'json', src: { sound: { src: '{param:soundname}' } },
    } }],
  },
  heading: { type: 'label', text: '{param:title} ({param:count})' },
  spacer: { constraints: { size: 8 } },
  top: { type: 'label', text: '{param:text}', constraints: { region: 'top' } },
  toggle: { type: 'checkbox', checked: '{param:checked}' },
} as const satisfies Record<string, Component>;
type Names = Assert<Equal<TemplateParameterNames<typeof templates.soundbutton>, 'soundname'>>;
type Multiple = Assert<Equal<TemplateParameterNames<typeof templates.heading>, 'title' | 'count'>>;
type Params = Assert<Equal<TemplateParameters<typeof templates.toggle>, { checked: import('alfred-ui-types').JSONValue }>>;
const instances = [
  { type: 'template', src: 'soundbutton', params: { soundname: 'Glass' } },
  { type: 'template', src: 'heading', params: { title: 'Count', count: 2 } },
  { type: 'template', src: 'toggle', params: { checked: true } },
  { type: 'template', src: 'spacer' },
] as const satisfies readonly TemplateReference<typeof templates>[];
// @ts-expect-error 未定义模板。
const badName: TemplateReference<typeof templates> = { type: 'template', src: 'unknown', params: {} };
// @ts-expect-error 必须提供参数表。
const noParams: TemplateReference<typeof templates> = { type: 'template', src: 'soundbutton' };
// @ts-expect-error src 与参数集合保持关联。
const wrongParams: TemplateReference<typeof templates> = { type: 'template', src: 'soundbutton', params: { title: 'Hi' } };
// @ts-expect-error 多余参数在对象字面量中被拒绝。
const extraParam: TemplateReference<typeof templates> = { type: 'template', src: 'soundbutton', params: { soundname: 'Glass', extra: 1 } };
// @ts-expect-error 无参数模板不接受任意参数。
const extraEmpty: TemplateReference<typeof templates> = { type: 'template', src: 'spacer', params: { extra: 1 } };
const external: TemplateReference<{ 'templates/title.json': { text: '{param:title}' } }> = {
  type: 'template', src: 'templates/title.json', params: { title: 'External contract' },
};

const items = [{ value: 'apple' }, { type: 'separator', value: 'ignored' }, { value: 'banana' }] as const;
const picker: PickerFor<typeof items> = { type: 'picker', items, selected: 'banana' };
// @ts-expect-error 不属于选项值。
const wrongPicker: PickerFor<typeof items> = { type: 'picker', items, selected: 'carrot' };
// @ts-expect-error separator 的 value 不贡献可选值。
const separatorPicker: PickerFor<typeof items> = { type: 'picker', items, selected: 'ignored' };

const root = {
  type: 'view', layout: 'border', components: [
    { type: 'template', src: 'top', params: { text: 'Inherited region' } },
    { type: 'template', src: 'soundbutton', params: { soundname: 'Glass' }, constraints: { region: 'bottom' } },
    { type: 'view', layout: 'flex', constraints: { region: 'centre' }, components: [
      { type: 'checkbox', checked: true, constraints: { grid: { row: 0, col: 0 } } },
    ] },
  ],
} as const satisfies ContextualComponent<typeof templates>;
// @ts-expect-error border 直接子组件要求 region。
const missingRegion: ContextualComponent<typeof templates> = { type: 'view', layout: 'border', components: [{ type: 'label', text: 'Missing' }] };
// @ts-expect-error flex 子组件要求 grid。
const missingGrid: ContextualComponent<typeof templates> = { type: 'view', layout: 'flex', components: [{ type: 'button', text: 'Missing' }] };
// @ts-expect-error 模板自身没有 region 时需要实例提供。
const missingTemplateRegion: TemplateReference<typeof templates, 'border'> = { type: 'template', src: 'soundbutton', params: { soundname: 'Glass' } };
// @ts-expect-error 实例覆盖约束后不能丢失 region。
const invalidOverride: TemplateReference<typeof templates, 'border'> = { type: 'template', src: 'top', params: { text: 'Hi' }, constraints: { size: 10 } };
// @ts-expect-error 分发式处理仍保留 checkbox.checked 类型。
const invalidChild: ContextualComponent<typeof templates> = { type: 'view', components: [{ type: 'checkbox', checked: 1 }] };
const dynamicRoot: ContextualComponent<typeof templates> = { type: 'view', layout: '{var:layout}', components: [{ type: 'button', text: 'Dynamic parent' }] };
const placeholderRoot: ContextualComponent<typeof templates> = { type: 'view', components: '{file:children.json}' };

const ui = { templates, bundleid: 'dev.example.ui', variablesconfig: { theme: { persist: true } }, window: { root } } as const satisfies ContextualAlfredUI<typeof templates>;
const withoutPersistence: ContextualAlfredUI<typeof templates> = { templates, variablesconfig: { theme: { persist: false } }, window: { root: {} } };
// @ts-expect-error 持久化需要顶层 bundleid。
const missingBundle: ContextualAlfredUI<typeof templates> = { templates, variablesconfig: { theme: { persist: true } }, window: { root: {} } };
const literal: 'border' = ui.window.root.layout;

void [text, checked, password, selection, wrongSelection, update, dataUpdate, updateID,
  wrongUpdate, wrongBehaviour, fn, wrongFunction, buttonTrigger, unconfirmedTrigger,
  instances, badName, noParams, wrongParams, extraParam, extraEmpty, external, picker,
  wrongPicker, separatorPicker, root, missingRegion, missingGrid, missingTemplateRegion,
  invalidOverride, invalidChild, dynamicRoot, placeholderRoot, ui, withoutPersistence,
  missingBundle, literal];
