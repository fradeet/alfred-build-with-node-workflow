/**
 * 可被 JSON 序列化的数据；不包含 undefined、函数、BigInt 等值。
 * @see https://www.alfredapp.com/help/alfredui/properties/
 * @example const value = { compact: true, tags: ['one', 'two'] } satisfies JSONValue;
 */
export type JSONValue = string | number | boolean | null | JSONObject | readonly JSONValue[];

/**
 * 动态变量、数据行等由使用方命名的 JSON 对象。
 * @see https://www.alfredapp.com/help/alfredui/properties/
 * @example const value = { 'title.text': 'Hello' } satisfies JSONObject;
 */
export interface JSONObject {
  /** 每个键对应一个 JSON 值。 */
  [key: string]: JSONValue;
}

/**
 * 整个值被替换时保留变量的原始类型；拼接到文本中时得到字符串。
 * @see https://www.alfredapp.com/help/alfredui/placeholders/
 * @example const value = '{var:category}' satisfies VariablePlaceholder;
 */
export type VariablePlaceholder = `{var:${string}}`;
/**
 * 工作流常量占位符。
 * @see https://www.alfredapp.com/help/alfredui/placeholders/
 * @example const value = '{const:version}' satisfies ConstantPlaceholder;
 */
export type ConstantPlaceholder = `{const:${string}}`;
/**
 * 读取相对文件，内容继续参与预处理。
 * @see https://www.alfredapp.com/help/alfredui/placeholders/
 * @example const value = '{file:components/header.json}' satisfies FilePlaceholder;
 */
export type FilePlaceholder = `{file:${string}}`;
/**
 * 读取相对文件，内容不再参与预处理。
 * @see https://www.alfredapp.com/help/alfredui/placeholders/
 * @example const value = '{fileraw:data.json}' satisfies RawFilePlaceholder;
 */
export type RawFilePlaceholder = `{fileraw:${string}}`;
/**
 * 模板参数；仅在实例化模板时替换。
 * @see https://www.alfredapp.com/help/alfredui/templates/
 * @example const value = '{param:title}' satisfies ParameterPlaceholder;
 */
export type ParameterPlaceholder = `{param:${string}}`;
/**
 * 动作执行时读取组件 getter，例如 {value:self.text}。
 * @see https://www.alfredapp.com/help/alfredui/properties/getters/
 * @example const value = '{value:search.text}' satisfies ValuePlaceholder;
 */
export type ValuePlaceholder = `{value:${string}.${string}}`;
/**
 * 动作执行时读取 dataview 当前数据行中的值。
 * @see https://www.alfredapp.com/help/alfredui/placeholders/
 * @example const value = '{data:name}' satisfies DataPlaceholder;
 */
export type DataPlaceholder = `{data:${string}}`;

/**
 * 解析配置前可替换整个字段值的占位符。
 * 参数占位符用于模板定义；不验证名称存在性或替换后的值类型。
 * @see https://www.alfredapp.com/help/alfredui/placeholders/
 * @example const value = '{var:font}' satisfies PreprocessingPlaceholder;
 */
export type PreprocessingPlaceholder = VariablePlaceholder | ConstantPlaceholder
  | FilePlaceholder | RawFilePlaceholder | ParameterPlaceholder;

/**
 * 含预处理占位符的复合字符串；替换结果始终为字符串。
 * @see https://www.alfredapp.com/help/alfredui/placeholders/
 * @example const value = 'Hello {var:name}' satisfies PreprocessingText;
 */
export type PreprocessingText = `${string}${PreprocessingPlaceholder}${string}`;

/**
 * 动态参数文本，可组合变量、组件 getter、数据行值和模板参数。
 * @see https://www.alfredapp.com/help/alfredui/placeholders/
 * @example const value = 'select{var:direction}' satisfies DynamicArgument;
 */
export type DynamicArgument = `${string}${VariablePlaceholder | ValuePlaceholder
  | DataPlaceholder | ParameterPlaceholder}${string}`;

/**
 * 原始值或完整占位符；字符串枚举还支持含占位符的复合文本。
 * @see https://www.alfredapp.com/help/alfredui/placeholders/
 * @template T 官方属性的原始值类型。
 * @example const value = '{var:enabled}' satisfies Input<boolean>;
 */
export type Input<T> = T | PreprocessingPlaceholder | (T extends string ? PreprocessingText : never);

/**
 * 单值或数组；只读数组可直接由 as const 配置传入。
 * @see https://www.alfredapp.com/help/alfredui/properties/
 * @template T 单个元素的类型。
 * @example const value = ['one', 'two'] satisfies OneOrMany<string>;
 */
export type OneOrMany<T> = T | readonly T[];

/**
 * 变量值保留 JSON 类型，支持对象和数组；不是仅字符串的环境变量表。
 * @see https://www.alfredapp.com/help/alfredui/variables/
 * @example const value = { count: 2, selected: null } satisfies Variables;
 */
export type Variables = Readonly<Record<string, JSONValue>>;

/**
 * 宽高对象。各使用位置的默认值及数值范围见对应属性说明。
 * @see https://www.alfredapp.com/help/alfredui/layouts/constraints/
 * @example const value = { width: 320, height: 240 } satisfies Size;
 */
export interface Size {
  /** 宽度，整数像素；0 通常表示自动计算。 */
  width?: Input<number>;
  /** 高度，整数像素；0 通常表示自动计算。 */
  height?: Input<number>;
}

/**
 * 支持 HEX、rgb()、hsv()、macOS 与用户定义的颜色常量。
 * HEX 支持 RRGGBB / RRGGBBAA；RGB 通道 0–255；HSV 为 0–359、0–100、0–100。
 * rgb() / hsv() 可附加 0–1 的透明度。
 * 保留开放字符串以容纳自定义常量；不验证色值格式或范围。
 * 深浅色对象形式见仓库 SF Symbols Browser 示例，可分别提供两种外观下的颜色。
 * @see https://www.alfredapp.com/help/alfredui/properties/colour/
 * @example const value = 'systemOrangeColor' satisfies Colour;
 */
export type Colour = string | { readonly dark: string; readonly light: string };

/**
 * 图片缩放方式：保持比例适应、保持比例铺满、拉伸或原尺寸居中。
 * @see https://www.alfredapp.com/help/alfredui/components/imageview/
 * @example const value = 'fit' satisfies ImageResize;
 */
export type ImageResize = 'fit' | 'fill' | 'stretch' | 'centre';

/**
 * 文本字体配置。
 * @see https://www.alfredapp.com/help/alfredui/properties/font/
 * @example const value = { size: 'large', weight: 'bold' } satisfies Font;
 */
export interface Font {
  /** 整数像素或系统字号名称。默认 default。 */
  size?: Input<number | 'default' | 'hairline' | 'extrasmall' | 'small' | 'medium'
    | 'large' | 'extralarge' | 'ginormous'>;
  /** 默认 false；true 使用等宽字体，digits 仅令数字等宽。 */
  monospaced?: Input<boolean | 'digits'>;
  /** 字重，默认 regular。 */
  weight?: Input<'ultralight' | 'thin' | 'light' | 'regular' | 'medium' | 'semibold'
    | 'bold' | 'heavy' | 'black'>;
  /** 字宽，默认 standard；仅非等宽字体生效。 */
  width?: Input<'compressed' | 'condensed' | 'standard' | 'expanded'>;
}

/**
 * 图片、文件图标、文件类型图标或 SF Symbol。
 * @see https://www.alfredapp.com/help/alfredui/properties/image/
 * @example const value = { type: 'symbol', src: 'face.smiling' } satisfies Image;
 */
export interface Image {
  /** 默认 file；fileicon 读取文件图标，filetypeicon 读取类型图标。 */
  type?: Input<'file' | 'fileicon' | 'filetypeicon' | 'symbol'>;
  /** 必填。图片路径、目标文件路径或 SF Symbol 名称，由 type 决定。 */
  src: Input<string>;
  /** 首选尺寸；单独指定一边时推导另一边，0 表示自动。 */
  size?: Input<Size>;
}
