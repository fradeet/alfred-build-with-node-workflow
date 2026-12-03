import type { ComponentUpdate, JSONActions, JSONObject } from 'alfred-ui-types';
import { renderConstraint } from '../settings.ts';

export function run(argv: string[]): string {
  const [action, ...items] = argv;
  const highlight = 'alfredSelectedResultBackgroundColor';
  const variables: JSONObject = {};
  const liveRender: ComponentUpdate = {};
  const constraints = {
    auto: {} as ComponentUpdate,
    fit: {} as ComponentUpdate,
    centre: {} as ComponentUpdate,
  };
  const output = { variables, update: { ids: {
    TryAlfredUI_liveRenderButton: liveRender,
    TryAlfredUI_autoConstraintButton: constraints.auto,
    TryAlfredUI_fitConstraintButton: constraints.fit,
    TryAlfredUI_centreConstraintButton: constraints.centre,
  } } } satisfies JSONActions;

  function selectConstraint(value: string | undefined): void {
    const selected = renderConstraint(value);
    for (const key of Object.keys(constraints) as (keyof typeof constraints)[]) {
      constraints[key].contenttintcolour = key === selected ? highlight : null;
    }
    variables.TryAlfredUI_container_constraint = selected;
  }

  switch (action) {
    case 'setall':
      if (items[0] === '1') liveRender.contenttintcolour = highlight;
      selectConstraint(items[1]);
      variables.TryAlfredUI_live_render = items[0] === '1';
      break;
    case 'fliprender':
      liveRender.contenttintcolour = items[0] === '1' ? null : highlight;
      variables.TryAlfredUI_live_render = items[0] === '0';
      break;
    case 'setconstraint':
      selectConstraint(items[0]);
      break;
  }
  return JSON.stringify(output);
}
