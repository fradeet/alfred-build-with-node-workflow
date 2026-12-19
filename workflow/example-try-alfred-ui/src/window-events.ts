import type { Event } from 'alfred-ui-types';

export const windowEvents = [
  {
    "triggers": "preload",
    "action": [
      {
        "type": "script",
        "src": "scripts/init-editor",
        "args": "{var:TryAlfredUI_input}"
      },
      {
        "type": "script",
        "src": "scripts/settings-buttons",
        "args": [ "setall", "{var:TryAlfredUI_live_render}", "{var:TryAlfredUI_container_constraint}" ]
      }
    ]
  },
  {
    "triggers": "launched",
    "action": {
      "type": "script",
      "src": "scripts/render",
      "args": [ "{var:TryAlfredUI_live_render}", "0", "{var:TryAlfredUI_container_constraint}", "{value:TryAlfredUI_writeArea.text}" ]
    }
  },
  {
    "triggers": "quit",
    "action": { "type": "json", "src": { "variables": { "TryAlfredUI_previous_json": "{value:TryAlfredUI_writeArea.text}" } } }
  }
] as const satisfies readonly Event[];
