/** JSON Utility 格式，也可由 Run Script 等文本输出对象提供：https://www.alfredapp.com/help/workflows/utilities/json/json/ */
export interface JSONUtility {
  /** 参数、配置和变量必须放在此对象中。 */
  alfredworkflow: JSONUtilityWorkflow;
}

export interface JSONUtilityWorkflow {
  /** 传给下一个对象的参数；省略时清空 query，使用 '{query}' 保留原值。 */
  arg?: JSONUtilityArgument;
  /** 仅覆盖下游对象中提供的配置字段；可在 Alfred 画布中通过 Copy Configuration 获取字段。 */
  config?: JSONUtilityConfig;
  variables?: JSONUtilityVariables;
}

/** 单个参数，或多个字符串参数。 */
export type JSONUtilityArgument = string | string[];

/** 下游对象的部分配置；具体字段及其含义取决于目标对象。 */
export type JSONUtilityConfig = { [key: string]: JSONUtilityValue };

/** 配置可使用的 JSON 值，不包含 undefined、函数等非 JSON 数据。 */
export type JSONUtilityValue =
  | string
  | number
  | boolean
  | null
  | JSONUtilityValue[]
  | JSONUtilityConfig;

/** 传给下游对象，并在当前工作流流转中可用的环境变量。 */
export type JSONUtilityVariables = Record<string, string>;
