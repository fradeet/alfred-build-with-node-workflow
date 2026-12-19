import type { View } from "alfred-ui-types";

export const symbolName = {
  constraints: {
    region: "bottom",
  },
  type: "view",
  layout: "inline",
  direction: "vertical",
  spacing: 8,
  components: [
    {
      textalign: "centre",
      id: "symbolName",
      type: "label",
      font: {
        size: 20,
        monospaced: true,
      },
    },
    {
      textalign: "centre",
      id: "symbolCategories",
      type: "label",
      colour: "secondaryLabelColor",
    },
  ],
} as const satisfies View;
