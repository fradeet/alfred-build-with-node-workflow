import type { AlfredUI } from "alfred-ui-types";
import { searchField } from "./components/search_field.ts";
import { symbolsList } from "./components/symbols_list.ts";
import { symbolName } from "./components/symbol_name.ts";
import { symbolPreview } from "./components/symbol_preview.ts";
import { symbolAvailability } from "./components/symbol_availability.ts";

export const ui = {
  log: {
    level: "info",
    internal: true,
  },
  window: {
    root: {
      shortcuts: [
        {
          shortcut: "↑",
          action: {
            type: "function",
            src: "symbolsList",
            args: "selectup",
          },
        },
        {
          shortcut: "↓",
          action: {
            type: "function",
            src: "symbolsList",
            args: "selectdown",
          },
        },
        {
          shortcut: "←",
          action: {
            type: "function",
            src: "symbolsList",
            args: "selectprevious",
          },
        },
        {
          shortcut: "→",
          action: {
            type: "function",
            src: "symbolsList",
            args: "selectnext",
          },
        },
      ],
      type: "view",
      layout: "border",
      components: [
        {
          constraints: {
            region: "centre",
          },
          type: "view",
          layout: "border",
          padding: 16,
          spacing: 16,
          components: [searchField, symbolsList, symbolName],
        },
        {
          constraints: {
            region: "right",
          },
          type: "view",
          layout: "stack",
          background: {
            dark: "#00000077",
            light: "#ffffff77",
          },
          components: [
            {
              constraints: {
                position: "top",
              },
              id: "symbolDetails",
              type: "view",
              layout: "inline",
              direction: "vertical",
              padding: 16,
              spacing: 32,
              components: [symbolPreview, symbolAvailability],
            },
          ],
        },
      ],
    },
  },
} as const satisfies AlfredUI;
