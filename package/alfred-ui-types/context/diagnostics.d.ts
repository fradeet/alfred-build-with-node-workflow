import type { AlfredUI } from '../schema/config.js';
import type { ReferenceRegistry, UIRegistry } from './references.js';

type Key = string | number;
type At<Path extends string, K extends Key> = Path extends '' ? `${K}` : `${Path}.${K}`;
/** 仅用于诊断的不可构造标记；不是需要添加到配置中的属性。 */
declare const invalidConfiguration: unique symbol;
type UIError<Path extends string, Message extends string> = {
  readonly [invalidConfiguration]: `${Path extends '' ? 'ui' : Path}: ${Message}`;
};
/** 元组优先按原始键查询；普通数组的字符串索引读取其元素类型。 */
type Property<T, K extends PropertyKey> = T extends unknown ? K extends keyof T ? T[K]
  : T extends readonly (infer Item)[] ? K extends `${number}` ? Item : never : never : never;
/** 只筛选显式判别字段；字典的索引签名不表示必填 type / layout / src。 */
type Match<V, E, K extends PropertyKey> = E extends unknown ? string extends keyof E ? E
  : K extends keyof E ? K extends keyof V ? V[K] extends E[K] ? E : never
    : {} extends Pick<E, K> ? E : never
  : E : never;
type Candidates<V, E> = V extends { type: 'template' }
  ? Match<V, Match<V, Match<V, Extract<E, object>, 'type'>, 'layout'>, 'src'>
  : Match<V, Match<V, Extract<E, object>, 'type'>, 'layout'>;
type Missing<V, E> = E extends object ? {
  [K in keyof E]-?: K extends keyof V ? never : {} extends Pick<E, K> ? never : K
}[keyof E] : never;

/** never 已擦除预期类型时，使用当前值及引用表解释常见错误。 */
type Rejected<V, R, Path extends string> = V extends { type: 'function'; src: infer ID extends string }
  ? ID extends keyof R
    ? { args: UIError<At<Path, 'args'>, `Unsupported function for component "${ID}"`> }
    : { src: UIError<At<Path, 'src'>, `Unknown component ID "${ID}"`> }
  : V extends { type: 'template'; src: infer S extends string }
    ? { src: UIError<At<Path, 'src'>, `Unknown or invalid template "${S}"`> }
  : V extends string ? V extends `${string}{value:${string}`
    ? UIError<Path, `Invalid getter reference in "${V}"`> : UIError<Path, 'Unknown property or invalid value'>
  : UIError<Path, 'Unknown property or invalid value'>;
type BadKeys<V, E> = { [K in keyof V]-?: [V[K]] extends [Property<E, K>] ? never : K }[keyof V];
type ObjectErrors<V, E, R, Path extends string, Depth extends readonly unknown[]> =
  [BadKeys<V, E> | Missing<V, E>] extends [never] ? UIError<Path, 'Invalid combination of properties'> : {
    [K in keyof V as [V[K]] extends [Property<E, K>] ? never : K]:
      K extends Key ? Diagnose<V[K], Property<E, K>, R, At<Path, K>, [...Depth, 0]> : never;
  } & {
    [K in Extract<Missing<V, E>, Key>]: UIError<At<Path, K>, 'Missing required property'>;
  };
type Diagnose<V, E, R, Path extends string = '', Depth extends readonly unknown[] = []> =
  Depth['length'] extends 20 ? UIError<Path, 'Invalid configuration'>
  : [V] extends [E] ? unknown
  : [E] extends [never] ? Rejected<V, R, Path>
  : V extends readonly unknown[] ? [Extract<E, readonly unknown[]>] extends [never]
    ? UIError<Path, 'Invalid array'>
    : { [K in keyof V]: Diagnose<V[K], Property<Extract<E, readonly unknown[]>, K>, R, At<Path, Extract<K, Key>>, [...Depth, 0]> }
  : V extends object ? [Candidates<V, E>] extends [never] ? Rejected<V, R, Path>
    : ObjectErrors<V, Candidates<V, E>, R, Path, Depth>
  : V extends true ? Path extends `${string}.persist` ? UIError<Path, 'persist: true requires bundleid'> : E
  : V extends string ? Path extends `${string}.args` | `${string}.args.${number}`
    ? UIError<Path, `Unsupported function "${V}"`> : E
  : E;

/**
 * 包内诊断投影。StrictAlfredUI 决定是否通过，此处只解释已失败的配置。
 * 无法定位的联合关系回退为整体错误，不能因投影丢失信息而接受非法输入。
 * 与 UI 相交后再比较，避免对泛型参数递归展开整个协议。
 */
export type DiagnoseUI<UI extends AlfredUI, Expected, Additional extends ReferenceRegistry = {}> =
  Diagnose<UI, Expected, UIRegistry<UI, Additional>> extends infer Detail
    ? [UI] extends [UI & Detail] ? UIError<'ui', 'Invalid combination of properties'> : Detail
    : never;
