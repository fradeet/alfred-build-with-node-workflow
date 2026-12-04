import type { AlfredUI } from './config.js';
import type { Component } from './components.js';
import type {
  ComponentKind, ComponentGettersFor, ComponentUpdateFor, ComponentFunctionsFor,
} from './component-spec.js';
import type {
  Action, FunctionAction, JSONAction, JSONActions, ComponentFunction, WindowFunction,
  InsertCommand, UpdateCommand, ReplaceCommand, RemoveCommand, FunctionsCommand,
  PopupMenuCommand, OpenDialogCommand,
} from './actions.js';
import type { ContextualComponent } from './inference.js';
import type { Layout } from './layouts.js';
import type { Input, OneOrMany, DynamicArgument } from './values.js';
import type { ExactInput } from './exact.js';

/** 显式契约中的窗口标记；仅用于类型上下文，不写入 UI JSON。 */
export interface WindowTarget { type: 'window' }
/** ID → 组件配置或窗口标记。外部文件及动态组件可用完整协议类型补充。 */
export type ReferenceRegistry = Readonly<Record<string, Component | WindowTarget>>;

type StaticID<S> = S extends string ? string extends S ? never
  : S extends `${string}{${string}` ? never : S : never;
type ParamString<S extends string, P> = S extends `{param:${infer K}}`
  ? K extends keyof P ? P[K] : CompositeParams<S, P>
  : CompositeParams<S, P>;
/** 复合文本递归始终走字符串分支；仅整个字段替换时才保留参数原始类型。 */
type CompositeParams<S extends string, P> = S extends `${infer Head}{param:${infer K}}${infer Tail}`
    ? K extends keyof P ? P[K] extends string | number | boolean | null
      ? `${Head}${P[K]}${CompositeParams<Tail, P>}` : S : S
    : S;
type Substitute<T, P, D extends readonly unknown[] = []> = D['length'] extends 20 ? T
  : T extends string ? ParamString<T, P>
  : T extends object ? { [K in keyof T]: Substitute<T[K], P, [...D, 0]> } : T;
/** Internal shared template substitution; not re-exported from the package entry. */
export type { Substitute as SubstituteParameters };
type Overrides<Base, Instance> = Omit<Base, Extract<keyof Instance, 'id' | 'constraints'>>
  & Pick<Instance, Extract<keyof Instance, 'id' | 'constraints'>>;
type Resolve<C, T, D extends readonly unknown[] = []> = D['length'] extends 20 ? C
  : C extends { type: 'template'; src: infer S extends keyof T }
    ? Resolve<Overrides<Substitute<T[S], C extends { params: infer P } ? P : {}>, C>, T, [...D, 0]>
    : C;
type Nodes<C, T, D extends readonly unknown[] = []> = D['length'] extends 20 ? never
  : C extends readonly unknown[] ? Nodes<C[number], T, [...D, 0]>
  : C extends object ? ResolvedNodes<Resolve<C, T>, T, D> : never;
type ResolvedNodes<C, T, D extends readonly unknown[]> = C extends object
  ? C | (C extends { type: 'dataview' | 'file' | 'template' } ? never
    : C extends { components: infer Children } ? Nodes<Children, T, [...D, 0]> : never)
  : never;
type NodeID<N> = N extends { id: infer ID } ? StaticID<ID> : never;
/** map 等生成的节点可包含联合 ID；按成员包含关系选节点，不要求整个联合赋给单一 ID。 */
type NodesForID<N, ID> = N extends { id: infer IDs } ? ID extends StaticID<IDs> ? N : never : never;
type ByID<N> = { [ID in NodeID<N>]: NodesForID<N, ID> };
type Merge<A, B> = Omit<A, keyof B> & B;

/**
 * 从组件树提取静态 ID，并保留布局等结构信息；getter / update 另按完整协议查询。
 * 只遍历 components，不扫描事件返回值、未使用的模板或 DataView.cell.root。
 * 内联模板会以已知 params 展开，实例 id / constraints 覆盖模板字段。
 * 外部文件、动态 ID 和超出 20 层的内容不展开；Additional 可显式补充或覆盖契约。
 * @example type Registry = ComponentRegistry<{ type: 'checkbox'; id: 'remember' }>;
 */
export type ComponentRegistry<Root, Templates = {}, Additional extends ReferenceRegistry = {}> =
  Merge<ByID<Nodes<Root, Templates>>, Additional>;
type TemplatesOf<U> = U extends { templates: infer T } ? T : {};
type WindowEntry<W> = W extends { id: infer ID } ? { [K in StaticID<ID>]: WindowTarget } : {};
/**
 * 从完整 UI 提取组件和 window.id；Additional 描述调用方保证存在的动态/外部目标。
 * 此快照不追踪 insert / remove / replace 之后的运行时状态，也不检查重复 ID。
 * @example type Registry = UIRegistry<{ window: { id: 'main'; root: { id: 'title'; type: 'label' } } }>;
 */
export type UIRegistry<UI, Additional extends ReferenceRegistry = {}> = UI extends { window: infer W }
  ? W extends { root: infer Root }
    ? Merge<Merge<ComponentRegistry<Root, TemplatesOf<UI>>, WindowEntry<W>>, Additional> : Additional
  : Additional;

type Kind<C> = C extends { type: infer K } ? Extract<K, ComponentKind | 'window'>
  : C extends object ? 'view' : never;
type Getters<C> = Kind<C> extends infer K ? K extends ComponentKind
  ? unknown extends ComponentGettersFor<K> ? never : ComponentGettersFor<K> : never : never;
type Paths<T, D extends readonly unknown[] = []> = D['length'] extends 8 ? never
  : T extends readonly unknown[] ? never
  : T extends object ? string extends keyof T ? string
    : { [K in keyof T & string]: K | `${K}.${Paths<T[K], [...D, 0]>}` }[keyof T & string]
  : never;
type ValuesFor<ID extends string, C> = `{value:${ID}.${Paths<Getters<C>>}}`;
/**
 * 所有已知 getter 占位符，包含 selected.value 等嵌套路径。
 * Self 是当前组件种类；省略时不允许 self。保留完整组件 getter，不限于已填写字段。
 * @see https://www.alfredapp.com/help/alfredui/properties/getters/
 * @example type Checked = ValueReference<{ remember: { type: 'checkbox' } }, 'checkbox'>;
 */
export type ValueReference<R, Self extends ComponentKind = never> = {
  [K in Exclude<keyof R & string, 'self'>]: ValuesFor<K, R[K]>
}[Exclude<keyof R & string, 'self'>] | ValuesFor<'self', { type: Self }>;

type Functions<C> = Kind<C> extends infer K ? K extends 'window' ? WindowFunction
  : K extends ComponentKind ? unknown extends ComponentFunctionsFor<K> ? never : ComponentFunctionsFor<K>
  : never : never;
type Updates<C> = Kind<C> extends infer K ? K extends ComponentKind
  ? unknown extends ComponentUpdateFor<K> ? never : ComponentUpdateFor<K> : never : never;
type ComponentIDs<R> = { [K in keyof R & string]: R[K] extends WindowTarget ? never : K }[keyof R & string];
type ViewIDs<R> = { [K in keyof R & string]: [Kind<R[K]>] extends [never] ? never
  : [Kind<R[K]>] extends ['view'] ? K : never }[keyof R & string];
type CallableIDs<R> = { [K in keyof R & string]: [Functions<R[K]>] extends [never] ? never : K }[keyof R & string];
type LayoutOf<C> = C extends { layout: infer L } ? L extends Layout ? L : 'stack' : 'stack';
/** 空映射必须拒绝多余键；裸 {} 在结构类型系统中不会拒绝任意键。 */
type EmptyMap = Readonly<Record<string, never>>;
type FunctionMap<R> = [CallableIDs<R>] extends [never] ? EmptyMap : {
  readonly [K in CallableIDs<R>]?: Input<OneOrMany<Input<Functions<R[K]>>>>;
};
type UpdateMap<R> = [ComponentIDs<R>] extends [never] ? EmptyMap : {
  readonly [K in ComponentIDs<R>]?: Input<Updates<R[K]>>;
};
type InsertMap<R, T> = [ViewIDs<R>] extends [never] ? EmptyMap : {
  readonly [K in ViewIDs<R>]?: Input<readonly Input<ContextualComponent<T, LayoutOf<R[K]>>>[]>;
};
type ReplaceMap<R, T> = [ComponentIDs<R>] extends [never] ? EmptyMap : {
  readonly [K in ComponentIDs<R>]?: Input<ContextualComponent<T>>;
};
/**
 * 静态目标 ID 与函数名相关联的动作；动态 src / args 仍保留显式占位符。
 * 动态返回的函数名称无法由目标类型证明，需由运行时保证。
 * @example const a = { type: 'function', src: 'fruit', args: 'selectnext' } satisfies FunctionActionFor<{ fruit: { type: 'picker' } }>;
 */
export type FunctionActionFor<R> = {
  [K in CallableIDs<R>]: Omit<FunctionAction, 'src' | 'args'> & {
    src: K;
    args?: OneOrMany<Functions<R[K]> | DynamicArgument>;
  }
}[CallableIDs<R>] | (Omit<FunctionAction, 'src' | 'args'> & {
  src: DynamicArgument;
  args?: OneOrMany<ComponentFunction | DynamicArgument>;
});
/**
 * 按目标 Registry 关联 JSON 命令。insert 只接受 view，并复用目标布局的子约束。
 * replace / remove 只检查组件 ID；不追踪命令执行后的组件状态。
 * 映射键须为已知静态 ID，整个命令/ids 仍可通过 Input 占位符动态提供。
 * getter 字符串检查另使用 CheckedAction / ReferencedAlfredUI。
 * @example type Response = JSONActionsFor<{ title: { type: 'label' } }>;
 */
export type JSONActionsFor<R, Templates = {}> = Omit<JSONActions,
  'functions' | 'update' | 'insert' | 'replace' | 'remove' | 'popupmenu' | 'opendialog'> & {
  functions?: Input<Omit<FunctionsCommand, 'ids'> & { ids?: Input<FunctionMap<R>> }>;
  update?: Input<Omit<UpdateCommand, 'ids'> & { ids?: Input<UpdateMap<R>> }>;
  insert?: Input<Omit<InsertCommand, 'ids'> & { ids?: Input<InsertMap<R, Templates>> }>;
  replace?: Input<Omit<ReplaceCommand, 'ids'> & { ids?: Input<ReplaceMap<R, Templates>> }>;
  remove?: Input<Omit<RemoveCommand, 'ids'> & { ids?: Input<OneOrMany<Input<ComponentIDs<R>>>> }>;
  popupmenu?: Input<Omit<PopupMenuCommand, 'src'> & { src?: Input<ComponentIDs<R>> }>;
  opendialog?: Input<Omit<OpenDialogCommand, 'action'> & { action?: Input<OneOrMany<Input<ActionFor<R, Templates>>>> }>;
};
/**
 * Action 的可选引用关联入口；变量/args 内的 getter 字符串需要二次字面量检查。
 * @example type OnClick = ActionFor<{ browser: { type: 'webkitview' } }>;
 */
export type ActionFor<R, Templates = {}> = Exclude<Action, FunctionAction | JSONAction>
  | FunctionActionFor<R>
  | (Omit<JSONAction, 'src'> & { src: string | JSONActionsFor<R, Templates> });

/** 检查已知文本中的每个 getter；普通 string 和动态生成的占位符无法静态检查。 */
type GetterText<S extends string, R, Self extends ComponentKind> =
  S extends `${string}{value:${infer Ref}}${infer Rest}`
    ? `{value:${Ref}}` extends ValueReference<R, Self> ? GetterText<Rest, R, Self> : false : true;
type CheckValues<V, R, Self extends ComponentKind, D extends readonly unknown[] = []> =
  D['length'] extends 20 ? V
  : V extends string ? GetterText<V, R, Self> extends true ? V : never
  : V extends object ? { [K in keyof V]: CheckValues<V[K], R, Self, [...D, 0]> } : V;
/**
 * 检查一个保留字面量的动作及其 getter；Self 指定事件所属组件种类。
 * 这是名称/路径检查，不证明动态值类型和占位符解析阶段是否合法。
 * @example type Checked = CheckedAction<{ type: 'log'; args: '{value:self.checked}' }, {}, 'checkbox'>;
 */
export type CheckedAction<A, R, Self extends ComponentKind = never, Templates = {}> =
  A & ActionFor<R, Templates> & CheckAction<A, R, Self, Templates>;

type CheckAction<A, R, Self extends ComponentKind, T, D extends readonly unknown[] = []> =
  D['length'] extends 20 ? A
  : A extends readonly unknown[] ? { [K in keyof A]: CheckAction<A[K], R, Self, T, [...D, 0]> }
  : A extends object ? A & ActionFor<R, T> & {
    [K in keyof A]: K extends 'src' ? A extends { type: 'json' }
      ? CheckCommands<A[K], R, Self, T, [...D, 0]> : CheckValues<A[K], R, Self>
      : K extends 'variables' | 'args' ? CheckValues<A[K], R, Self> : A[K]
  } : A;
type CheckEvents<E, R, Self extends ComponentKind, T, D extends readonly unknown[]> =
  E extends readonly unknown[] ? { [K in keyof E]: CheckEvents<E[K], R, Self, T, D> }
  : E extends object ? { [K in keyof E]: K extends 'action' ? CheckAction<E[K], R, Self, T, D> : E[K] } : E;
type CheckMenu<M, R, Self extends ComponentKind, T, D extends readonly unknown[]> =
  D['length'] extends 20 ? M
  : M extends readonly unknown[] ? { [K in keyof M]: CheckMenu<M[K], R, Self, T, [...D, 0]> }
  : M extends object ? { [K in keyof M]: K extends 'action' ? CheckAction<M[K], R, Self, T, D>
    : K extends 'submenu' ? CheckMenu<M[K], R, Self, T, [...D, 0]> : M[K] } : M;
type CheckMap<M, R, T, D extends readonly unknown[]> = M extends object
  ? { [K in keyof M]: M[K] extends readonly unknown[]
    ? { [I in keyof M[K]]: CheckNode<M[K][I], R, T, D> }
    : CheckNode<M[K], R, T, D> } : M;
type CheckUpdateMap<M, R, T, D extends readonly unknown[]> = M extends object
  ? { [K in keyof M]: K extends keyof R ? CheckFields<M[K], R, T, D, SelfKind<R[K]>> : M[K] } : M;
/** 普通 payload 检查 getter；嵌套组件/动作字段交给专门逻辑，保留各自的 self 上下文。 */
type CheckPayload<P, Skip extends PropertyKey, R, Self extends ComponentKind> = P extends object
  ? { [K in keyof P]: K extends Skip ? P[K] : CheckValues<P[K], R, Self> }
  : CheckValues<P, R, Self>;
type CheckCommands<J, R, Self extends ComponentKind, T, D extends readonly unknown[]> =
  D['length'] extends 20 ? J
  : J extends object ? J & JSONActionsFor<R, T> & ExactInput<J, JSONActionsFor<R, T>> & {
    [K in keyof J]: K extends 'insert' | 'replace' ? J[K] extends { ids: infer M }
      ? CheckPayload<J[K], 'ids', R, Self> & { ids: CheckMap<M, R, T, [...D, 0]> } : CheckValues<J[K], R, Self>
    : K extends 'update' ? J[K] extends { ids: infer M }
      ? CheckPayload<J[K], 'ids', R, Self> & { ids: CheckUpdateMap<M, R, T, [...D, 0]> } : CheckValues<J[K], R, Self>
    : K extends 'sheet' ? J[K] extends { root: infer C }
      ? CheckPayload<J[K], 'root', R, Self> & { root: CheckNode<C, R, T, [...D, 0]> } : CheckValues<J[K], R, Self>
    : K extends 'opendialog' ? CheckPayload<J[K], 'action', R, Self> & CheckEvents<J[K], R, Self, T, [...D, 0]>
    : K extends 'popupmenu' ? J[K] extends { menu: infer M }
      ? CheckPayload<J[K], 'menu', R, Self> & { menu: CheckMenu<M, R, Self, T, [...D, 0]> } : CheckValues<J[K], R, Self>
    : CheckValues<J[K], R, Self>
  } : J;
type SelfKind<C, R = {}> = [Kind<C>] extends ['file' | 'template']
  ? C extends { id: infer ID extends keyof R } ? Extract<Kind<R[ID]>, ComponentKind> : never
  : Extract<Kind<C>, ComponentKind>;
type CheckNode<C, R, T, D extends readonly unknown[] = []> = D['length'] extends 20 ? C
  : C extends object ? C extends { type: 'template' }
    ? Resolve<C, T> extends infer Expanded
      ? Expanded extends { type: 'template' } ? C
        : Expanded extends CheckFields<Expanded, R, T, D> ? C : never
      : never
    : CheckFields<C, R, T, D> : C;
type CheckFields<C, R, T, D extends readonly unknown[], Self extends ComponentKind = SelfKind<C, R>> = {
  [K in keyof C]: K extends 'components' ? C[K] extends readonly unknown[]
    ? { [I in keyof C[K]]: CheckNode<C[K][I], R, T, [...D, 0]> } : C[K]
  : K extends 'events' | 'shortcuts' ? CheckEvents<C[K], R, Self, T, [...D, 0]>
  : K extends 'menu' ? CheckMenu<C[K], R, Self, T, [...D, 0]> : C[K]
};
/**
 * 已定义 UI 的第二遍引用检查；使用 ui satisfies ReferencedAlfredUI<typeof ui>。
 * 组件先用 AlfredUI / ContextualAlfredUI 检查结构，避免变量自引用初始化。
 * 不扫描未实例化模板、DataView.cell 或外部文件；单元格应使用自己的局部 Registry 单独检查。
 * Additional 可补充动态 ID 或覆盖外部组件契约。递归最多 20 层，不追踪运行时状态变化。
 * @example type Checked = ReferencedAlfredUI<{ window: { root: { type: 'label'; id: 'title' } } }>;
 */
export type ReferencedAlfredUI<UI extends AlfredUI, Additional extends ReferenceRegistry = {}> = UI & {
  window: UI['window'] extends { root: infer Root }
    ? UI['window'] & { root: CheckNode<Root, UIRegistry<UI, Additional>, TemplatesOf<UI>> }
    : UI['window'];
};
