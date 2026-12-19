import type {
  AlfredUI, Component, ComponentRegistry, UIRegistry, ValueReference, FunctionActionFor,
  JSONActionsFor, ActionFor, CheckedAction, ReferencedAlfredUI, Label, Button,
} from 'alfred-ui-types';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;

const root = {
  id: 'container', layout: 'border', components: [
    { type: 'textfield', id: 'query', constraints: { region: 'top' } },
    { type: 'checkbox', id: 'remember', constraints: { region: 'bottom' } },
    { type: 'picker', id: 'fruit', constraints: { region: 'left' }, items: [{ value: 'apple' }] },
    { type: 'view', id: 'content', constraints: { region: 'centre' }, components: [
      { type: 'label', id: 'title' },
      { type: 'webkitview', id: 'browser', src: 'about:blank' },
      { type: 'passwordfield', id: 'password' },
      { type: 'textarea', id: 'editor' },
      { type: 'file', id: 'external', src: 'external.json' },
      { type: 'dataview', id: 'results', cell: { root: { type: 'label', id: 'cellTitle' } }, data: { src: [] } },
      { type: 'button', id: '{var:dynamicID}' },
    ] },
  ],
} as const satisfies Component;
type R = ComponentRegistry<typeof root>;
type IDs = Assert<Equal<keyof R, 'container' | 'query' | 'remember' | 'fruit' | 'content' | 'title' | 'browser' | 'password' | 'editor' | 'external' | 'results'>>;
type NoCell = Assert<Equal<Extract<keyof R, 'cellTitle'>, never>>;
const checkboxValue: ValueReference<R> = '{value:remember.checked}';
const pickerObject: ValueReference<R> = '{value:fruit.selected}';
const nestedValue: ValueReference<R> = '{value:fruit.selected.value}';
const passwordValue: ValueReference<R> = '{value:password.text}';
const selfValue: ValueReference<R, 'checkbox'> = '{value:self.checked}';
// @ts-expect-error 未设置 checked 的 checkbox 仍有 getter；textfield 没有该 getter。
const wrongGetter: ValueReference<R> = '{value:query.checked}';
// @ts-expect-error 不能读取普通配置属性。
const configGetter: ValueReference<R> = '{value:title.colour}';
// @ts-expect-error 不存在的全局 ID。
const missingGetter: ValueReference<R> = '{value:cellTitle.text}';
// @ts-expect-error 未提供当前组件时不能读取 self。
const missingSelf: ValueReference<R> = '{value:self.text}';
// @ts-expect-error checkbox self 不能读取 picker 属性。
const wrongSelf: ValueReference<R, 'checkbox'> = '{value:self.selected.value}';
// @ts-expect-error 外部文件种类未知，需显式契约。
const unknownFile: ValueReference<R> = '{value:external.text}';
type Extended = ComponentRegistry<typeof root, {}, { external: Label; dynamic: Button }>;
const externalGetter: ValueReference<Extended> = '{value:external.text}';
const dynamicGetter: ValueReference<Extended> = '{value:dynamic.text}';

type DottedID = ComponentRegistry<{ type: 'label'; id: 'section.title' }>;
const dotted: ValueReference<DottedID> = '{value:section.title.text}';
const templates = {
  field: { type: 'textfield', id: '{param:id}' },
  section: { id: 'fallback', layout: 'border', components: [{ type: 'template', src: 'field', params: { id: '{param:child}' }, constraints: { region: 'top' } }] },
  browser: { type: 'webkitview', id: 'old', src: 'about:blank' },
} as const satisfies Record<string, Component>;
const templated = {
  components: [
    { type: 'template', src: 'section', id: 'section', params: { child: 'search' } },
    { type: 'template', src: 'browser', id: 'web' },
  ],
} as const satisfies Component;
type TemplateRegistry = ComponentRegistry<typeof templated, typeof templates>;
type TemplateIDs = Assert<Equal<keyof TemplateRegistry, 'section' | 'search' | 'web'>>;
const templateGetter: ValueReference<TemplateRegistry> = '{value:search.text}';
const templateFunction: FunctionActionFor<TemplateRegistry> = { type: 'function', src: 'web', args: 'reload' };
const functionAction = { type: 'function', src: 'fruit', args: ['selectfirst', 'selectnext'] } as const satisfies FunctionActionFor<R>;
// @ts-expect-error 函数与目标关联。
const wrongFunction: FunctionActionFor<R> = { type: 'function', src: 'fruit', args: 'filterdata' };
// @ts-expect-error 没有函数的组件不能作为静态函数目标。
const labelFunction: FunctionActionFor<R> = { type: 'function', src: 'title', args: 'reload' };
// @ts-expect-error 目标不存在。
const unknownFunction: FunctionActionFor<R> = { type: 'function', src: 'missing', args: 'reload' };
const dynamicFunction: FunctionActionFor<R> = { type: 'function', src: '{var:target}', args: '{var:function}' };
const action: ActionFor<R> = { type: 'json', src: { functions: { ids: { browser: 'reload', editor: 'caretend' } } } };

const response = {
  update: { ids: { title: { text: 'Changed' }, remember: { checked: true }, results: { data: { modify: { delete: { uids: ['old'] } } } } } },
  insert: { ids: { container: [{ type: 'button', text: 'New', constraints: { region: 'right' } }], content: [{ type: 'label', text: 'Free layout' }] } },
  replace: { ids: { title: { type: 'textarea', text: 'Replacement' } } },
  remove: { ids: ['external', 'title'] },
  functions: { ids: { fruit: ['selectfirst', 'selectnext'] } },
  popupmenu: { src: 'remember', menu: [{ text: 'Hello' }] },
} as const satisfies JSONActionsFor<R>;
// @ts-expect-error 不把初始化缺省字段或字面量限制当成完整 setter 类型。
const wrongUpdate: JSONActionsFor<R> = { update: { ids: { query: { checked: true } } } };
// @ts-expect-error 未知更新目标。
const unknownUpdate: JSONActionsFor<R> = { update: { ids: { missing: { text: 'x' } } } };
// @ts-expect-error 更新不允许身份字段。
const identityUpdate: JSONActionsFor<R> = { update: { ids: { title: { id: 'new' } } } };
// @ts-expect-error label 不是容器。
const wrongInsert: JSONActionsFor<R> = { insert: { ids: { title: [{ type: 'label', text: 'x' }] } } };
// @ts-expect-error 插入时也要求父布局约束。
const noInsertRegion: JSONActionsFor<R> = { insert: { ids: { container: [{ type: 'label', text: 'x' }] } } };
// @ts-expect-error 未知删除目标。
const unknownRemove: JSONActionsFor<R> = { remove: { ids: ['missing'] } };
// @ts-expect-error 未知替换目标。
const unknownReplace: JSONActionsFor<R> = { replace: { ids: { missing: { type: 'label' } } } };
// @ts-expect-error 命令形式也关联函数和目标。
const wrongFunctions: JSONActionsFor<R> = { functions: { ids: { fruit: 'reload' } } };
// @ts-expect-error 空 Registry 不能退化为任意对象。
const emptyRegistry: JSONActionsFor<{}> = { update: { ids: { unknown: { text: 'x' } } } };
// @ts-expect-error 没有可调用对象时也不能退化为任意对象。
const noCallable: JSONActionsFor<{ title: Label }> = { functions: { ids: { title: 'reload' } } };
const dynamicCommands: JSONActionsFor<R> = { update: '{file:updates.json}', insert: { ids: '{var:inserts}' } };
// 数字对象键与同名字符串 ID 对应，不应被额外键检查误报。
type NumericIDRegistry = ComponentRegistry<{ type: 'label'; id: '1' }>;
const numericKeyUpdate = { type: 'json', src: { update: { ids: { 1: { text: 'Updated' } } } } } as const;
numericKeyUpdate satisfies CheckedAction<typeof numericKeyUpdate, NumericIDRegistry>;
const stringKeyUpdate = { type: 'json', src: { update: { ids: { '1': { text: 'Updated' } } } } } as const;
stringKeyUpdate satisfies CheckedAction<typeof stringKeyUpdate, NumericIDRegistry>;
const unknownNumericID = { type: 'json', src: { update: { ids: { 1: { text: 'OK' }, 2: { text: 'Unknown' } } } } } as const;
// @ts-expect-error 规范化数字键后仍须拒绝不存在的 ID。
unknownNumericID satisfies CheckedAction<typeof unknownNumericID, NumericIDRegistry>;
const numericWrongProperty = { type: 'json', src: { update: { ids: { 1: { text: 'OK', checked: true } } } } } as const;
// @ts-expect-error 数字键不能绕过目标组件的更新属性检查。
numericWrongProperty satisfies CheckedAction<typeof numericWrongProperty, NumericIDRegistry>;
const templateInsertion: JSONActionsFor<TemplateRegistry, typeof templates> = { insert: { ids: { section: [{ type: 'template', src: 'field', params: { id: 'newField' }, constraints: { region: 'top' } }] } } };

const capture = { type: 'script', src: 'run.js', args: ['{value:self.checked}', { nested: '{value:fruit.selected.value}' }, 'Query: {value:query.text}'] } as const;
capture satisfies CheckedAction<typeof capture, R, 'checkbox'>;
const badCapture = { type: 'script', src: 'run.js', args: ['{value:query.text} then {value:query.checked}'] } as const;
// @ts-expect-error 检查复合文本中的每个 getter。
badCapture satisfies CheckedAction<typeof badCapture, R, 'checkbox'>;
const badNested = { type: 'json', variables: { captured: { path: '{value:unknown.text}' } }, src: { speak: { text: '{var:captured}' } } } as const;
// @ts-expect-error 嵌套变量对象内的 getter 也检查。
badNested satisfies CheckedAction<typeof badNested, R>;

const ui = {
  templates,
  window: { id: 'main', root: {
    components: [root, {
      type: 'checkbox', id: 'own', events: [
        { triggers: 'changed', action: [
          { type: 'script', src: 'changed.js', args: ['{value:self.checked}', '{value:query.text}'] },
          { type: 'json', variables: { selected: '{value:fruit.selected.value}' }, src: response },
        ] },
      ],
      menu: [{ text: 'Read', submenu: [{ text: 'Value', action: { type: 'log', args: '{value:self.checked}' } }] }],
    }],
    shortcuts: [{ shortcut: '⌘R', action: { type: 'function', src: 'browser', args: 'reload' } }],
  } },
} as const satisfies AlfredUI;
ui satisfies ReferencedAlfredUI<typeof ui>;
type UR = UIRegistry<typeof ui>;
const windowFunction: FunctionActionFor<UR> = { type: 'function', src: 'main', args: ['zoom', 'close'] };
// @ts-expect-error 窗口不是普通组件删除目标。
const removeWindow: JSONActionsFor<UR> = { remove: { ids: 'main' } };
const local = { type: 'checkbox', events: { action: { type: 'log', args: '{value:self.checked}' } } } as const;
const localUI = { window: { root: local } } as const satisfies AlfredUI;
localUI satisfies ReferencedAlfredUI<typeof localUI>;
const badUI = { window: { root: { type: 'checkbox', events: { action: { type: 'log', args: '{value:self.text.noSuchGetter}' } } } } } as const satisfies AlfredUI;
// @ts-expect-error 当前组件 getter 检查已经接入整份 UI。
badUI satisfies ReferencedAlfredUI<typeof badUI>;
const badTargetUI = { window: { root: { type: 'button', events: { action: { type: 'json', src: { update: { ids: { missing: { text: 'x' } } } } } } } } } as const satisfies AlfredUI;
// @ts-expect-error 整份 UI 检查命令引用。
badTargetUI satisfies ReferencedAlfredUI<typeof badTargetUI>;
const badMenuUI = { window: { root: { menu: [{ text: 'Read', submenu: [{ text: 'Bad', action: { type: 'log', args: '{value:missing.text}' } }] }] } } } as const satisfies AlfredUI;
// @ts-expect-error 嵌套菜单动作也检查。
badMenuUI satisfies ReferencedAlfredUI<typeof badMenuUI>;
const callbackUI = { window: { root: { type: 'button', events: { action: { type: 'json', src: { opendialog: { action: { type: 'function', src: 'missing', args: 'reload' } } } } } } } } as const satisfies AlfredUI;
// @ts-expect-error 对话框回调不应绕过动作目标检查。
callbackUI satisfies ReferencedAlfredUI<typeof callbackUI>;
const cellUI = { window: { root: { type: 'dataview', data: { src: [] }, cell: { root: { type: 'label', id: 'local', events: { action: { type: 'log', args: '{value:self.notAGlobalGetter}' } } } } } } } as const satisfies AlfredUI;
// 本阶段不检查 cell 内部事件，避免错误套用全局上下文。
cellUI satisfies ReferencedAlfredUI<typeof cellUI>;
const dynamicUI = { window: { root: { type: 'button', events: { action: { type: 'function', src: 'later', args: 'reload' } } } } } as const satisfies AlfredUI;
dynamicUI satisfies ReferencedAlfredUI<typeof dynamicUI, { later: { type: 'webkitview' } }>;
// @ts-expect-error 没有显式契约时初始树并不知道 later。
dynamicUI satisfies ReferencedAlfredUI<typeof dynamicUI>;

void [checkboxValue, pickerObject, nestedValue, passwordValue, selfValue, wrongGetter,
  configGetter, missingGetter, missingSelf, wrongSelf, unknownFile, externalGetter,
  dynamicGetter, dotted, templateGetter, templateFunction, functionAction, wrongFunction,
  labelFunction, unknownFunction, dynamicFunction, action, response, wrongUpdate,
  unknownUpdate, identityUpdate, wrongInsert, noInsertRegion, unknownRemove, unknownReplace,
  wrongFunctions, emptyRegistry, noCallable, dynamicCommands, templateInsertion,
  capture, badCapture, badNested, windowFunction, removeWindow];

// 复合参数 ID 不应因字符串以 {param: 开始且以 } 结束而误当成单一参数。
const compoundTemplates = { field: { type: 'textfield', id: '{param:prefix}{param:name}' } } as const;
type CompoundRegistry = ComponentRegistry<{
  type: 'template'; src: 'field'; params: { prefix: 'search-'; name: 'input' };
}, typeof compoundTemplates>;
type CompoundIDs = Assert<Equal<keyof CompoundRegistry, 'search-input'>>;

const inheritedTemplates = {
  toggle: { type: 'checkbox', events: { action: { type: 'log', args: '{value:self.checked}' } } },
  badToggle: { type: 'checkbox', events: { action: { type: 'log', args: '{value:self.noSuchGetter}' } } },
} as const satisfies Record<string, Component>;
const inheritedUI = { templates: inheritedTemplates, window: { root: { type: 'template', src: 'toggle' } } } as const satisfies AlfredUI;
inheritedUI satisfies ReferencedAlfredUI<typeof inheritedUI>;
const badInheritedUI = { templates: inheritedTemplates, window: { root: { type: 'template', src: 'badToggle' } } } as const satisfies AlfredUI;
// @ts-expect-error 检查实例实际继承的模板事件。
badInheritedUI satisfies ReferencedAlfredUI<typeof badInheritedUI>;

const updateEvents = { type: 'json', src: { update: { ids: { remember: { events: { action: { type: 'log', args: '{value:self.checked}' } } } } } } } as const;
// 更新另一个组件的事件时，self 指更新目标，而非触发更新的原组件。
updateEvents satisfies CheckedAction<typeof updateEvents, R, 'button'>;
const badUpdateEvents = { type: 'json', src: { update: { ids: { query: { events: { action: { type: 'log', args: '{value:self.checked}' } } } } } } } as const;
// @ts-expect-error 更新后的 textfield 事件不能读取 checkbox getter。
badUpdateEvents satisfies CheckedAction<typeof badUpdateEvents, R, 'button'>;
const insertionEvents = { type: 'json', src: { insert: { ids: { content: [{ type: 'checkbox', events: { action: { type: 'log', args: '{value:self.checked}' } } }] } } } } as const;
insertionEvents satisfies CheckedAction<typeof insertionEvents, R, 'button'>;
const badInsertionEvents = { type: 'json', src: { insert: { ids: { content: [{ type: 'checkbox', events: { action: { type: 'log', args: '{value:self.selected}' } } }] } } } } as const;
// @ts-expect-error 插入组件事件也使用自身种类。
badInsertionEvents satisfies CheckedAction<typeof badInsertionEvents, R, 'button'>;
const badReplacementEvents = { type: 'json', src: { replace: { ids: { title: { type: 'checkbox', events: { action: { type: 'log', args: '{value:self.selected}' } } } } } } } as const;
// @ts-expect-error 替换内容中的事件按新组件种类检查。
badReplacementEvents satisfies CheckedAction<typeof badReplacementEvents, R>;
const sheetAction = { type: 'json', src: { sheet: { root: { type: 'checkbox', events: { action: { type: 'log', args: '{value:self.checked}' } } } } } } as const;
sheetAction satisfies CheckedAction<typeof sheetAction, R>;
const badSheetAction = { type: 'json', src: { sheet: { root: { type: 'checkbox', events: { action: { type: 'log', args: '{value:self.selected}' } } } } } } as const;
// @ts-expect-error sheet 内新增组件也不能读取错误的 self getter。
badSheetAction satisfies CheckedAction<typeof badSheetAction, R>;
const badShortcutUI = { window: { root: { shortcuts: [{ shortcut: '⌘X', action: { type: 'function', src: 'missing', args: 'reload' } }] } } } as const satisfies AlfredUI;
// @ts-expect-error 快捷键中的目标也要检查。
badShortcutUI satisfies ReferencedAlfredUI<typeof badShortcutUI>;

// 动态/外部文件契约按调用方提供的信息补充，不会打开文件或猜测文件内容。
const externalUI = { window: { root: { components: [
  { type: 'file', src: 'external.json', id: 'external' },
  { type: 'button', events: { action: { type: 'log', args: '{value:external.text}' } } },
] } } } as const satisfies AlfredUI;
externalUI satisfies ReferencedAlfredUI<typeof externalUI, { external: Label }>;
// @ts-expect-error 只有文件引用而无契约时不能证明 getter 存在。
externalUI satisfies ReferencedAlfredUI<typeof externalUI>;

// 不把未执行动作中的组件当成初始 UI 已经存在的目标。
const futureUI = { window: { root: { id: 'host', events: { action: { type: 'json', src: {
  insert: { ids: { host: [{ type: 'label', id: 'future' }] } },
} } } } } } as const satisfies AlfredUI;
type FutureIDs = Assert<Equal<keyof UIRegistry<typeof futureUI>, 'host'>>;
futureUI satisfies ReferencedAlfredUI<typeof futureUI>;

// Registry 查完整协议类型；更换初始值不改变 setter 的合法集合。
type LiteralRegistry = ComponentRegistry<{ id: 'title'; type: 'label'; text: 'Initial' }>;
const changedLiteral = { update: { ids: { title: { text: 'Different value' } } } } satisfies JSONActionsFor<LiteralRegistry>;
void changedLiteral;

// 种类动态不影响已声明 ID 的存在性；删除/替换无需先证明 getter 或 setter 能力。
type DynamicKindRegistry = ComponentRegistry<{ type: '{var:kind}'; id: 'dynamicKind' }>;
const removeDynamicKind = { remove: { ids: 'dynamicKind' } } satisfies JSONActionsFor<DynamicKindRegistry>;
const replaceDynamicKind = { replace: { ids: { dynamicKind: { type: 'label', text: 'Known replacement' } } } } satisfies JSONActionsFor<DynamicKindRegistry>;
void [removeDynamicKind, replaceDynamicKind];

const dynamicSelfUI = { window: { root: {
  type: '{var:kind}', id: 'dynamic', events: { action: { type: 'log', args: '{value:self.checked}' } },
} } } as const satisfies AlfredUI;
dynamicSelfUI satisfies ReferencedAlfredUI<typeof dynamicSelfUI, { dynamic: { type: 'checkbox' } }>;
// @ts-expect-error 未知种类无法自行证明 self.checked 存在。
dynamicSelfUI satisfies ReferencedAlfredUI<typeof dynamicSelfUI>;

// 复合文本的最后一个占位符同样需要字符串化，不能将原始值与 string 求交。
const primitiveSuffixTemplates = {
  field: { type: 'textfield', id: '{param:prefix}{param:suffix}' },
  multi: { type: 'label', id: '{param:prefix}{param:count}{param:enabled}' },
} as const satisfies Record<string, Component>;
const primitiveSuffixRoot = {
  components: [
    { type: 'template', src: 'field', params: { prefix: 'row-', suffix: 1 } },
    { type: 'template', src: 'field', params: { prefix: 'row-', suffix: true } },
    { type: 'template', src: 'field', params: { prefix: 'row-', suffix: null } },
    { type: 'template', src: 'multi', params: { prefix: 'row-', count: 2, enabled: false } },
  ],
} as const satisfies Component;
type PrimitiveSuffixRegistry = ComponentRegistry<typeof primitiveSuffixRoot, typeof primitiveSuffixTemplates>;
type PrimitiveSuffixIDs = Assert<Equal<keyof PrimitiveSuffixRegistry, 'row-1' | 'row-true' | 'row-null' | 'row-2false'>>;
const primitiveSuffixGetters = [
  '{value:row-1.text}', '{value:row-true.text}', '{value:row-null.text}', '{value:row-2false.text}',
] as const satisfies readonly ValueReference<PrimitiveSuffixRegistry>[];
// @ts-expect-error 字符串化仍保留具体字面量，不能接受任意编号。
const wrongSuffixGetter: ValueReference<PrimitiveSuffixRegistry> = '{value:row-99.text}';

// 整个字段只含一个占位符时仍保留原始 JSON 类型，不应变成字符串。
const rawValueTemplates = {
  view: { id: 'raw', hidden: '{param:hidden}', opacity: '{param:opacity}', background: '{param:background}', constraints: '{param:constraints}', components: '{param:children}' },
} as const satisfies Record<string, Component>;
type RawValueRegistry = ComponentRegistry<{
  type: 'template'; src: 'view'; params: {
    hidden: false; opacity: 0.5; background: null;
    constraints: { size: { width: 100 } };
    children: readonly [{ type: 'label'; id: 'rawChild' }];
  };
}, typeof rawValueTemplates>;
type RawBoolean = Assert<Equal<RawValueRegistry['raw']['hidden'], false>>;
type RawNumber = Assert<Equal<RawValueRegistry['raw']['opacity'], 0.5>>;
type RawNull = Assert<Equal<RawValueRegistry['raw']['background'], null>>;
type RawObject = Assert<Equal<RawValueRegistry['raw']['constraints'], { size: { width: 100 } }>>;
type RawArray = Assert<Equal<RawValueRegistry['raw']['components'], readonly [{ type: 'label'; id: 'rawChild' }]>>;
void [primitiveSuffixGetters, wrongSuffixGetter];

// map 生成的节点保留联合 ID；每个 ID 都应关联到该节点的组件类型。
const generatedFields = (['first', 'second'] as const).map(id => ({ type: 'textfield', id } as const));
const generatedPickers = (['choice1', 'choice2'] as const).map(id => ({ type: 'picker', id } as const));
const generatedUI = { window: { root: {
  components: [...generatedFields, ...generatedPickers],
  events: { action: { type: 'log', args: '{value:first.text}' } },
} } } as const satisfies AlfredUI;
generatedUI satisfies ReferencedAlfredUI<typeof generatedUI>;
type GeneratedRegistry = UIRegistry<typeof generatedUI>;
type GeneratedFieldKind = Assert<Equal<GeneratedRegistry['first']['type'], 'textfield'>>;
type GeneratedPickerKind = Assert<Equal<GeneratedRegistry['choice2']['type'], 'picker'>>;
const generatedGetters = ['{value:first.text}', '{value:second.text}', '{value:choice2.selected.value}'] as const satisfies readonly ValueReference<GeneratedRegistry>[];
const generatedResponse = {
  update: { ids: { first: { text: 'Changed' }, second: { text: 'Changed again' } } },
  functions: { ids: { choice1: 'selectnext', choice2: 'selectfirst' } },
} satisfies JSONActionsFor<GeneratedRegistry>;
// @ts-expect-error 联合 ID 的节点仍必须使用正确 getter。
const invalidGeneratedGetter: ValueReference<GeneratedRegistry> = '{value:first.checked}';
// @ts-expect-error 同一个 Registry 中的其他种类不应污染当前 ID 的类型。
const invalidGeneratedUpdate: JSONActionsFor<GeneratedRegistry> = { update: { ids: { first: { selected: 'apple' } } } };
// 无法静态确定的宽泛 string ID 不应污染其他已知 ID 的组件种类。
type MixedIDRegistry = ComponentRegistry<readonly [
  { type: 'textfield'; id: 'known' }, { type: 'checkbox'; id: string },
]>;
type KnownIDKind = Assert<Equal<MixedIDRegistry['known']['type'], 'textfield'>>;

// 普通 JSON 命令的字符串和嵌套数组也应检查 getter。
const badCopyGetter = { type: 'json', src: { copy: { src: '{value:missing.text}' } } } as const;
// @ts-expect-error 直接动作检查不应遗漏 copy.src。
badCopyGetter satisfies CheckedAction<typeof badCopyGetter, {}>;
const badCopyUI = { window: { root: { type: 'button', events: { action: badCopyGetter } } } } as const satisfies AlfredUI;
// @ts-expect-error 整份 UI 的检查也应拒绝未知 getter。
badCopyUI satisfies ReferencedAlfredUI<typeof badCopyUI>;
const badCopyArray = { type: 'json', src: { copy: { type: 'file', src: ['prefix {value:query.text} then {value:missing.text}'] } } } as const;
// @ts-expect-error 递归检查命令中的数组及同一字符串的全部 getter。
badCopyArray satisfies CheckedAction<typeof badCopyArray, R>;
const badSpeakGetter = { type: 'json', src: { speak: { text: '{value:remember.selected}' } } } as const;
// @ts-expect-error 不存在的组件属性也应被拒绝。
badSpeakGetter satisfies CheckedAction<typeof badSpeakGetter, R>;
const badNotificationGetter = { type: 'json', src: { notification: { post: [{ text: '{value:missing.text}' }] } } } as const;
// @ts-expect-error 普通命令中嵌套对象数组同样需要检查。
badNotificationGetter satisfies CheckedAction<typeof badNotificationGetter, R>;
const validPayloadGetters = { type: 'json', src: { copy: { src: '{value:query.text}' }, speak: { text: '{value:self.checked}' } } } as const;
// 这里只证明名称和路径，不证明 JSON 命令中的 getter 处理阶段是否合法。
validPayloadGetters satisfies CheckedAction<typeof validPayloadGetters, R, 'checkbox'>;
const badDialogPayload = { type: 'json', src: { opendialog: {
  folder: '{value:missing.text}', action: { type: 'log', args: '{value:self.checked}' },
} } } as const;
// @ts-expect-error 特殊回调之外的普通 payload 字段也不能漏检。
badDialogPayload satisfies CheckedAction<typeof badDialogPayload, R, 'checkbox'>;
void [generatedGetters, generatedResponse, invalidGeneratedGetter, invalidGeneratedUpdate];
