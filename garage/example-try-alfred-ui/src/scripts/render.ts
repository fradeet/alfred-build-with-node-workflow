import type { Component, ComponentUpdate, JSONActions, JSONObject } from 'alfred-ui-types';
import { parseJSON } from '../jxa.ts';
import { renderConstraint } from '../settings.ts';

function isObject(value: unknown): value is JSONObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function run(argv: string[]): string | undefined {
  const renderNow = argv[0] === '1';
  const formatNow = argv[1] === '1';
  if (!renderNow && !formatNow) return;

  const constraint = renderConstraint(argv[2]);
  const rawInput = argv[3] ?? '';
  const renderArea: ComponentUpdate = {};
  const writeArea: ComponentUpdate = {};
  const output = { update: { relayout: true, ids: {
    TryAlfredUI_renderArea: renderArea,
    TryAlfredUI_writeArea: writeArea,
  } } } satisfies JSONActions;

  function message(text: string, colour: string): string {
    renderArea.constraints = { position: 'centre' };
    renderArea.components = [{ type: 'label', text, colour }];
    return JSON.stringify(output);
  }

  if (rawInput === '') return message('Type JSON into the text area', 'secondaryLabelColor');
  const input = parseJSON(rawInput);
  if (!isObject(input)) return message('Invalid JSON', 'systemRedColor');

  if (formatNow) {
    try {
      writeArea.text = JSON.stringify(JSON.parse(rawInput), null, 2);
    } catch {
      return message('Parsable but invalid JSON\nCheck for trailing commas', 'systemYellowColor');
    }
  }

  const topComponent = isObject(input.window) ? input.window.root || input : input;
  if (!isObject(topComponent)) return message('Invalid JSON', 'systemRedColor');
  renderArea.constraints = { position: constraint === 'auto'
    ? (topComponent.type === 'view' || !topComponent.type ? 'fit' : 'centre') : constraint };
  // This is a JSON playground: Alfred validates the user-supplied component.
  renderArea.components = [topComponent as Component];
  return JSON.stringify(output);
}
