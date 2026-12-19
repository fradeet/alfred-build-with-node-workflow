/** JSON 对象的数字键会转成字符串；已声明的原始键仍优先匹配。 */
type ShapeKey<Key, Shape> = Key extends keyof Shape ? Key
  : Key extends number ? Extract<`${Key}`, keyof Shape> : never;

/** 包内工具：按联合分支递归检查额外键，保留字典索引签名；不提供运行时检查。 */
export type ExactInput<Value, Shape, Depth extends readonly unknown[] = []> =
  Depth['length'] extends 20 ? Value
  : Value extends unknown ? Shape extends unknown ? Value extends Shape
    ? Value extends readonly unknown[]
      ? Shape extends readonly (infer Item)[]
        ? { [K in keyof Value]: ExactInput<Value[K], Item, [...Depth, 0]> } : never
      : Value extends object ? Shape extends object
        ? { [K in keyof Value]: [ShapeKey<K, Shape>] extends [never] ? never
          : ExactInput<Value[K], Shape[ShapeKey<K, Shape>], [...Depth, 0]> } : never
      : Value
    : never : never : never;
