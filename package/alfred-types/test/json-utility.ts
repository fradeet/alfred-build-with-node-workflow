import type { JSONUtility } from 'alfred-types';
import type {
  JSONUtility as JSONUtilityOutput,
  JSONUtilityWorkflow,
  JSONUtilityArgument,
  JSONUtilityConfig,
  JSONUtilityValue,
  JSONUtilityVariables,
} from 'alfred-types/json-utility';

const minimal: JSONUtility = { alfredworkflow: {} };
const passthrough: JSONUtility = { alfredworkflow: { arg: '{query}' } };
const multipleArguments: JSONUtility = { alfredworkflow: { arg: ['apples', 'oranges'] } };
const result = {
  alfredworkflow: {
    arg: '{query}',
    config: {
      browser: 'com.apple.Safari',
      spaces: '+',
      url: '{query}',
      skipqueryencode: false,
      skipvarencode: false,
    },
    variables: { fruit: 'banana', vegetable: 'carrot' },
  },
} satisfies JSONUtilityOutput;
const workflow: JSONUtilityWorkflow = { variables: { status: 'ready' } };
const argumentsList: JSONUtilityArgument[] = ['', [], ['one', 'two']];
const config: JSONUtilityConfig = {
  nested: { values: ['text', 42, true, null, { enabled: false }] },
};
const values: JSONUtilityValue[] = ['text', 42, true, null, [], {}];
const variables: JSONUtilityVariables = { query: 'example' };

// @ts-expect-error The alfredworkflow wrapper is required.
const missingWrapper: JSONUtility = { arg: 'example' };
// @ts-expect-error The wrapped payload must be an object.
const invalidWorkflow: JSONUtility = { alfredworkflow: 'example' };
// @ts-expect-error Arguments must be strings or arrays of strings.
const invalidArgument: JSONUtility = { alfredworkflow: { arg: [123] } };
// @ts-expect-error Null is not a documented argument type.
const nullArgument: JSONUtilityWorkflow = { arg: null };
// @ts-expect-error Config must be an object.
const invalidConfig: JSONUtilityWorkflow = { config: 'example' };
// @ts-expect-error Config cannot be an array.
const arrayConfig: JSONUtilityWorkflow = { config: [] };
// @ts-expect-error Config values must be JSON data.
const functionConfig: JSONUtilityConfig = { callback: () => 'example' };
// @ts-expect-error Nested configuration values must also be JSON data.
const undefinedConfig: JSONUtilityConfig = { nested: { missing: undefined } };
// @ts-expect-error Environment variable values must be strings.
const invalidVariables: JSONUtility = { alfredworkflow: { variables: { count: 1 } } };

void [minimal, passthrough, multipleArguments, result, workflow, argumentsList, config, values,
  variables, missingWrapper, invalidWorkflow, invalidArgument, nullArgument, invalidConfig,
  arrayConfig, functionConfig, undefinedConfig, invalidVariables];
