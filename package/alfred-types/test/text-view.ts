import type { TextView } from 'alfred-types';
import type {
  TextView as TextViewOutput,
  TextViewBehaviour,
  TextViewVariables,
} from 'alfred-types/text-view';

const minimal: TextView = { response: 'Hello' };
const empty: TextView = { response: '' };
const result = {
  response: 'New content',
  footer: 'Generating…',
  actionoutput: false,
  behaviour: { response: 'append', scroll: 'end', inputfield: 'select' },
  variables: { stream_id: 'example', offset: '42' },
  rerun: 0.5,
} satisfies TextViewOutput;
const completed: TextView = { response: 'Done', actionoutput: true };
const defaultBehaviour: TextViewBehaviour = {};
const behaviours: TextViewBehaviour[] = [
  { response: 'replace', scroll: 'auto', inputfield: 'clear' },
  { response: 'append', scroll: 'start', inputfield: 'select' },
  { response: 'prepend', scroll: 'end' },
  { response: 'replacelast' },
];
const variables: TextViewVariables = { query: 'example' };

// @ts-expect-error Text View requires response even when forwarding output.
const missingResponse: TextView = { actionoutput: true };
// @ts-expect-error Response must be text.
const invalidResponse: TextView = { response: 123 };
// @ts-expect-error Footer must be text.
const invalidFooter: TextView = { response: '', footer: false };
// @ts-expect-error Automatic output requires a boolean.
const invalidActionOutput: TextView = { response: '', actionoutput: 'true' };
// @ts-expect-error Only the documented response modes are accepted.
const invalidResponseMode: TextViewBehaviour = { response: 'replaceLast' };
// @ts-expect-error Only the documented scroll modes are accepted.
const invalidScroll: TextViewBehaviour = { scroll: 'bottom' };
// @ts-expect-error Only the documented input field modes are accepted.
const invalidInputField: TextViewBehaviour = { inputfield: 'keep' };
// @ts-expect-error Session variables must be strings.
const invalidVariables: TextView = { response: '', variables: { offset: 42 } };
// @ts-expect-error Rerun is a number of seconds.
const invalidRerun: TextView = { response: '', rerun: '0.5' };
// @ts-expect-error Text View uses the official British spelling.
const invalidSpelling: TextView = { response: '', behavior: {} };

void [minimal, empty, result, completed, defaultBehaviour, behaviours, variables,
  missingResponse, invalidResponse, invalidFooter, invalidActionOutput, invalidResponseMode,
  invalidScroll, invalidInputField, invalidVariables, invalidRerun, invalidSpelling];
