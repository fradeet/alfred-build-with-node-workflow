import type { JSONActions } from 'alfred-ui-types';
import { clipboardText, envVar, parseJSON } from '../jxa.ts';

export function run(argv: string[]): string | undefined {
  const candidates = [
    argv[0], clipboardText(), envVar('TryAlfredUI_previous_json'),
    envVar('TryAlfredUI_init_template'),
  ];
  for (const text of candidates) {
    if (text !== undefined && parseJSON(text)) {
      return JSON.stringify({
        update: { ids: { TryAlfredUI_writeArea: { text } } },
      } satisfies JSONActions);
    }
  }
}
