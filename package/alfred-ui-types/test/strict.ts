import { defineUI } from 'alfred-ui-types';
import type { StrictAlfredUI, UIRegistry, ValueReference } from 'alfred-ui-types';

const ui = defineUI({
  bundleid: 'dev.example.strict',
  variablesconfig: { theme: { persist: true } },
  templates: { heading: { type: 'label', id: 'title', text: '{param:title}', constraints: { region: 'top' } } },
  window: { root: { layout: 'border', components: [
    { type: 'template', src: 'heading', params: { title: 'Hello' } },
    { type: 'picker', id: 'fruit', items: [{ value: 'apple' }], constraints: { region: 'centre' } },
    { type: 'button', constraints: { region: 'bottom' }, events: { action: {
      type: 'function', src: 'fruit', args: 'selectnext',
    } } },
  ] } },
});
const literal: 'fruit' = ui.window.root.components[1].id;
ui satisfies StrictAlfredUI<typeof ui>;
const getter: ValueReference<UIRegistry<typeof ui>> = '{value:title.text}';
defineUI({ window: { root: {} } });
// @ts-expect-error 严格检查只接受配置对象，不通过第二个参数绕过检查。
defineUI({ window: { root: {} } }, {});
defineUI({ variablesconfig: { theme: { persist: false } }, window: { root: {} } });
defineUI({ window: '{file:window.json}', templates: '{file:templates.json}' });
defineUI({ variables: { custom: { arbitrary: [1, null, true] } }, window: { root: {} } });
// JSON 会把数字属性键转成字符串，但返回对象仍保留原来的数字键推导。
const numericVariables = defineUI({ variables: { 0: 'zero', nested: { 1: 'one' } }, window: { root: {} } });
const numericLiteral: 'zero' = numericVariables.variables[0];
const numericRecord: Readonly<Record<number, string>> = { 0: 'zero' };
defineUI({ variables: numericRecord, window: { root: {} } });
defineUI({ window: { root: { type: 'label', id: '1', events: { action: {
  type: 'json', src: { update: { ids: { 1: { text: 'Updated' } } } },
} } } } });
defineUI({ window: { root: { type: 'view', layout: '{var:layout}', components: '{file:children.json}' } } });
defineUI({ window: { root: { type: 'label', id: 'title', events: { action: { type: 'json', src: { update: { ids: { title: { text: 'OK' } } } } } } } } });
const validUpdate = { type: 'json', src: { update: { ids: { title: { text: 'OK' } } } } } as const;
defineUI({ window: { root: { type: 'label', id: 'title', events: { action: validUpdate } } } });
const generated = (['first', 'second'] as const).map(id => ({ type: 'textfield', id } as const));
defineUI({ window: { root: { components: generated, events: { action: { type: 'log', args: '{value:second.text}' } } } } });
defineUI({ window: { root: { type: 'dataview', data: { src: [{ uid: 'one', custom: { nested: true } }] } } } });

// @ts-expect-error 必须有窗口。
defineUI({});
// @ts-expect-error 基础字段类型错误。
defineUI({ window: { root: { type: 'checkbox', checked: 1 } } });
// @ts-expect-error 内联配置的额外键也被拒绝。
defineUI({ window: { root: { type: 'button', txet: 'Typo' } } });
const spread = { text: 'Hello', txet: 'Typo' };
// @ts-expect-error 对象展开也不能隐藏额外键。
defineUI({ window: { root: { type: 'button', ...spread } } });
const existing = { window: { root: { type: 'label', text: 'Hi' } }, debgu: true } as const;
// @ts-expect-error 已有配置对象的顶层额外键。
defineUI(existing);
declare const condition: boolean;
const conditional = condition
  ? { window: { root: {} } } as const
  : { window: { root: { type: 'button', txet: 'Typo' } } } as const;
// @ts-expect-error 联合输入的每个分支都必须通过检查。
defineUI(conditional);
// @ts-expect-error 嵌套属性的额外键。
defineUI({ window: { size: { width: 400, widht: 500 }, root: {} } });
// @ts-expect-error layout 联合分支不能混用专属字段。
defineUI({ window: { root: { layout: 'border', rows: 2 } } });
// @ts-expect-error 必须提供模板参数。
defineUI({ templates: { heading: { type: 'label', text: '{param:title}' } }, window: { root: { type: 'template', src: 'heading' } } });
// @ts-expect-error 未声明的模板。
defineUI({ window: { root: { type: 'template', src: 'missing' } } });
// @ts-expect-error 多余模板参数。
defineUI({ templates: { heading: { type: 'label', text: '{param:title}' } }, window: { root: { type: 'template', src: 'heading', params: { title: 'Hi', typo: 1 } } } });
// @ts-expect-error border 子组件需要 region。
defineUI({ window: { root: { layout: 'border', components: [{ type: 'label', text: 'No region' }] } } });
// @ts-expect-error flex 子组件需要 grid。
defineUI({ window: { root: { layout: 'flex', components: [{ type: 'button' }] } } });
// @ts-expect-error persist 需要 bundleid。
defineUI({ variablesconfig: { theme: { persist: true } }, window: { root: {} } });
// @ts-expect-error 组件 ID 必须存在。
defineUI({ window: { root: { events: { action: { type: 'function', src: 'missing', args: 'reload' } } } } });
// @ts-expect-error 函数必须属于目标组件。
defineUI({ window: { root: { type: 'picker', id: 'fruit', events: { action: { type: 'function', src: 'fruit', args: 'reload' } } } } });
// @ts-expect-error getter 必须属于 self。
defineUI({ window: { root: { type: 'checkbox', events: { action: { type: 'log', args: '{value:self.noSuchGetter}' } } } } });
// @ts-expect-error 引用文本内的 ID 必须存在。
defineUI({ window: { root: { events: { action: { type: 'log', args: 'Value: {value:missing.text}' } } } } });

// @ts-expect-error 已知 ID 与未知 ID 混用仍应拒绝。
defineUI({ window: { root: { type: 'label', id: 'title', events: { action: { type: 'json', src: { update: { ids: { title: { text: 'OK' }, missing: { text: 'Bad' } } } } } } } } });
// @ts-expect-error 目标组件更新不能混入其他种类的属性。
defineUI({ window: { root: { type: 'label', id: 'title', events: { action: { type: 'json', src: { update: { ids: { title: { text: 'OK', checked: true } } } } } } } } });
// @ts-expect-error 插入内容必须满足目标 view 的布局约束。
defineUI({ window: { root: { id: 'container', layout: 'border', events: { action: { type: 'json', src: { insert: { ids: { container: [{ type: 'button' }] } } } } } } } });
const mixedUpdate = { type: 'json', src: { update: { ids: { title: { text: 'OK' }, missing: { text: 'Bad' } } } } } as const;
// @ts-expect-error 已有变量中的未知 ID 也应拒绝。
defineUI({ window: { root: { type: 'label', id: 'title', events: { action: mixedUpdate } } } });
const mixedFields = { type: 'json', src: { update: { ids: { title: { text: 'OK', checked: true } } } } } as const;
// @ts-expect-error 已有变量中的错误更新属性也应拒绝。
defineUI({ window: { root: { type: 'label', id: 'title', events: { action: mixedFields } } } });

const defineExternalUI = defineUI.withReferences<{ browser: { type: 'webkitview' } }>();
defineExternalUI({ window: { root: { events: { action: { type: 'function', src: 'browser', args: 'reload' } } } } });
// @ts-expect-error 外部组件同样检查函数能力。
defineExternalUI({ window: { root: { events: { action: { type: 'function', src: 'browser', args: 'selectnext' } } } } });

void [literal, getter, numericLiteral];
