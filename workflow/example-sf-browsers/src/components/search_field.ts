import type { TextField } from "alfred-ui-types";

export const searchField = {
  constraints: {
    region: "top",
  },
  id: "searchField",
  type: "textfield",
  placeholder: "Search",
  background: "#00000033",
  bordered: false,
  focus: true,
  focusring: false,
  textinsets: {
    horizontal: 8,
    vertical: 8,
  },
  font: {
    size: 16,
  },
  events: [
    {
      triggers: "changed",
      action: {
        type: "function",
        src: "symbolsList",
        args: "filterdata",
      },
    },
    {
      triggers: "actioned",
      action: {
        type: "json",
        src: {
          finish: {
            args: "{value:symbolsList.selected.name}",
          },
        },
      },
    },
  ],
} as const satisfies TextField;
