import type {
  Button, Checkbox, Component, ComponentConfigFor, ComponentFunctionsFor, ComponentGettersFor,
  ComponentKind, ComponentSpecMap, ComponentTriggersFor, ComponentUpdate, ComponentUpdateFor,
  EventTrigger, PasswordField, PreprocessingText, WindowFunction,
} from 'alfred-ui-types/schema';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type Kinds = Expect<Equal<ComponentKind, Exclude<NonNullable<Component['type']>, PreprocessingText>>>;
type Config = Expect<Equal<ComponentConfigFor<'button' | 'checkbox'>, Button | Checkbox>>;
type ButtonFunctions = Expect<Equal<ComponentFunctionsFor<'button'>, never>>;
type WebKitFunctions = Expect<Equal<ComponentFunctionsFor<'webkitview'>, 'back' | 'forward' | 'reload'>>;
type FileFunctions = Expect<Equal<ComponentFunctionsFor<'file'>, unknown>>;
type TemplateGetters = Expect<Equal<ComponentGettersFor<'template' | 'checkbox'>, unknown>>;
type ReadBoolean = Expect<Equal<ComponentGettersFor<'checkbox'>['checked'], boolean>>;
type PickerSelection = Expect<Equal<ComponentGettersFor<'picker'>['selected'], { text: string; value: string }>>;
type MouseTriggers = Expect<Equal<ComponentTriggersFor<'button'>, 'actioned' | 'mousedown'>>;
type DataViewTriggers = Expect<Equal<ComponentTriggersFor<'dataview'>, 'changed'>>;
type TriggerUnion = Expect<Equal<ComponentTriggersFor<'checkbox' | 'button'>, 'changed' | 'actioned' | 'mousedown'>>;
type TriggerFallback = Expect<Equal<ComponentTriggersFor<'passwordfield' | 'button'>, EventTrigger>>;
type UnresolvedUpdate = Expect<Equal<ComponentUpdateFor<'file' | 'template'>, unknown>>;

export const readPassword: ComponentGettersFor<'passwordfield'> = { text: 'input' };
const attemptedPreset = { type: 'passwordfield', text: 'secret' } as const;
// @ts-expect-error password text is getter-only even for a previously declared value.
export const password: PasswordField = attemptedPreset;
// @ts-expect-error the Component union must preserve the getter-only rule.
export const passwordComponent: Component = attemptedPreset;

export const viewUpdate = { layout: 'inline', direction: 'horizontal' } satisfies ComponentSpecMap['view']['update'];
export const increment = { data: { modify: { delete: { uids: ['old'] } } } } satisfies ComponentUpdateFor<'dataview'>;
export const generalIncrement = increment satisfies ComponentUpdate;
export const textBehaviour = { behaviour: { mode: 'append' } } satisfies ComponentUpdateFor<'textarea'>;
export const generalBehaviour = textBehaviour satisfies ComponentUpdate;
// @ts-expect-error a DataView update never takes a textarea behaviour.
export const badDataViewUpdate: ComponentUpdateFor<'dataview'> = textBehaviour;
// @ts-expect-error component-specific update may not change identity.
export const replacement: ComponentUpdateFor<'label'> = { type: 'label' };
// @ts-expect-error window functions and WebKit functions have separate queries.
export const invalidWindowFn: WindowFunction = 'reload';
