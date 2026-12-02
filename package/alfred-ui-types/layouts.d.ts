import type { Input, Size } from './values.js';

/**
 * 布局名称；view 默认使用 stack。
 * @see https://www.alfredapp.com/help/alfredui/layouts/
 * @example const value = 'border' satisfies Layout;
 */
export type Layout = 'stack' | 'border' | 'grid' | 'inline' | 'form' | 'flex';
/**
 * border 布局的五个区域；上下占满宽度，左右占剩余高度，中间填充剩余空间。
 * @see https://www.alfredapp.com/help/alfredui/layouts/border/
 * @example const value = 'centre' satisfies BorderRegion;
 */
export type BorderRegion = 'top' | 'right' | 'bottom' | 'left' | 'centre';
/**
 * 组件在分配区域中的位置；fit 填满区域，其他值按方向对齐。
 * @see https://www.alfredapp.com/help/alfredui/layouts/constraints/
 * @example const value = 'topright' satisfies Position;
 */
export type Position = 'fit' | 'centre' | 'top' | 'right' | 'bottom' | 'left'
  | 'topright' | 'bottomright' | 'bottomleft' | 'topleft';

/**
 * flex 布局的定位、跨行列与调整大小权重。
 * @see https://www.alfredapp.com/help/alfredui/layouts/constraints/
 * @example const value = { col: 0, row: 1, colspan: 2, colweight: 1 } satisfies GridConstraints;
 */
export interface GridConstraints {
  /** 列索引；整数 0–1024，默认 0。 */
  col?: Input<number>;
  /** 行索引；整数 0–1024，默认 0。 */
  row?: Input<number>;
  /** 跨列数；整数 1–1024，默认 1。 */
  colspan?: Input<number>;
  /** 跨行数；整数 1–1024，默认 1。 */
  rowspan?: Input<number>;
  /** 列宽分配权重；0–1，默认 0；跨列时平均分配权重。 */
  colweight?: Input<number>;
  /** 行高分配权重；0–1，默认 0；跨行时平均分配权重。 */
  rowweight?: Input<number>;
}

/**
 * 外部留白，会计入组件的计算尺寸；四边均为整数像素。
 * @see https://www.alfredapp.com/help/alfredui/layouts/constraints/
 * @example const value = { top: 8, bottom: 8 } satisfies Insets;
 */
export interface Insets {
  /** 上侧留白；0–128，默认 0。 */
  top?: Input<number>;
  /** 右侧留白；0–128，默认 0。 */
  right?: Input<number>;
  /** 下侧留白；0–128，默认 0。 */
  bottom?: Input<number>;
  /** 左侧留白；0–128，默认 0。 */
  left?: Input<number>;
}

/**
 * 组件在父布局中的定位提示。父布局依赖在文档中说明，不跨组件检查。
 * @see https://www.alfredapp.com/help/alfredui/layouts/constraints/
 * @example const value = { region: 'top', size: { height: 48 } } satisfies Constraints;
 */
export interface Constraints {
  /** border 父布局要求提供该字段。 */
  region?: Input<BorderRegion>;
  /** 默认 fit，填充分配的空间。 */
  position?: Input<Position>;
  /** 默认 none；position 不为 fit 时沿指定方向拉伸。 */
  stretch?: Input<'none' | 'horizontal' | 'vertical'>;
  /** flex 父布局要求提供该对象。 */
  grid?: Input<GridConstraints>;
  /** 组件四边的额外留白。 */
  insets?: Input<Insets>;
  /** 首选尺寸；整数同时设置宽高；对象中的 0 表示自动。 */
  size?: Input<number | Size>;
}

/**
 * 直接写在 view 上的布局属性，保留布局与专属字段的关系。
 * @see https://www.alfredapp.com/help/alfredui/layouts/
 * @example const value = { layout: 'inline', direction: 'vertical' } satisfies LayoutProperties;
 */
export type LayoutProperties = StackLayout | BorderLayout | FormLayout
  | InlineLayout | GridLayout | FlexLayout | DynamicLayout;

/**
 * 重叠堆放组件，后面的组件位于上层；缺省布局也是 stack。
 * @see https://www.alfredapp.com/help/alfredui/layouts/stack/
 * @example const value = { layout: 'stack' } satisfies StackLayout;
 */
export interface StackLayout {
  /** 默认 stack。 */
  layout?: 'stack';
}
/**
 * 按子组件的 constraints.region 分配五个区域。
 * @see https://www.alfredapp.com/help/alfredui/layouts/border/
 * @example const value = { layout: 'border' } satisfies BorderLayout;
 */
export interface BorderLayout {
  /** 选择 border 布局。 */
  layout: 'border';
}
/**
 * 两个组件为一组组成表单行；左列按内容定宽，右列填充余下宽度。
 * @see https://www.alfredapp.com/help/alfredui/layouts/form/
 * @example const value = { layout: 'form' } satisfies FormLayout;
 */
export interface FormLayout {
  /** 选择 form 布局。 */
  layout: 'form';
}
/**
 * 顺序横向或纵向排列组件。
 * @see https://www.alfredapp.com/help/alfredui/layouts/inline/
 * @example const value = { layout: 'inline', direction: 'vertical' } satisfies InlineLayout;
 */
export interface InlineLayout {
  /** 选择 inline 布局。 */
  layout: 'inline';
  /** 默认 horizontal；vertical 改为纵向排列。 */
  direction?: Input<'horizontal' | 'vertical'>;
}
/**
 * 组件按行顺序放入等尺寸单元格，允许留空。
 * @see https://www.alfredapp.com/help/alfredui/layouts/grid/
 * @example const value = { layout: 'grid', rows: 2, cols: 3 } satisfies GridLayout;
 */
export interface GridLayout {
  /** 选择 grid 布局。 */
  layout: 'grid';
  /** 行数；整数 1–128，默认 2。 */
  rows?: Input<number>;
  /** 列数；整数 1–128，默认 2。 */
  cols?: Input<number>;
}
/**
 * 使用子组件的 constraints.grid 定位和分配跨行列空间。
 * @see https://www.alfredapp.com/help/alfredui/layouts/flex/
 * @example const value = { layout: 'flex', rows: 3, cols: 3 } satisfies FlexLayout;
 */
export interface FlexLayout {
  /** 选择 flex 布局。 */
  layout: 'flex';
  /** 行数；整数 1–128，默认 2。 */
  rows?: Input<number>;
  /** 列数；整数 1–128，默认 2。 */
  cols?: Input<number>;
}
/**
 * 布局名由占位符提供；其专属属性在运行时才能确认是否适用。
 * @see https://www.alfredapp.com/help/alfredui/components/view/
 * @example const value = { layout: '{var:layout}' } satisfies DynamicLayout;
 */
export interface DynamicLayout {
  /** 解析后的值应为受支持的布局名称。 */
  layout: import('./values.js').PreprocessingText;
  /** inline 的排列方向；默认 horizontal。 */
  direction?: Input<'horizontal' | 'vertical'>;
  /** grid / flex 行数；整数 1–128，默认 2。 */
  rows?: Input<number>;
  /** grid / flex 列数；整数 1–128，默认 2。 */
  cols?: Input<number>;
}
