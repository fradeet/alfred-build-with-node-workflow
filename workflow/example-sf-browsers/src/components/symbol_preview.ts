import type { View } from "alfred-ui-types";

export const symbolPreview = {
  type: "view",
  layout: "flex",
  cols: 16,
  rows: 24,
  spacing: 4,
  components: [
    {
      constraints: {
        size: 128,
        grid: {
          col: 0,
          row: 0,
          colspan: 16,
          rowspan: 16,
        },
      },
      id: "symbolPreview128",
      type: "imageview",
      image: {
        type: "symbol",
        src: "",
      },
      contenttintcolour: "labelColor",
    },
    {
      constraints: {
        size: 64,
        grid: {
          col: 0,
          row: 16,
          colspan: 8,
          rowspan: 8,
        },
      },
      id: "symbolPreview64",
      type: "imageview",
      image: {
        type: "symbol",
        src: "",
      },
      contenttintcolour: "labelColor",
    },
    {
      constraints: {
        size: 32,
        grid: {
          col: 10,
          row: 16,
          colspan: 4,
          rowspan: 4,
        },
      },
      id: "symbolPreview32",
      type: "imageview",
      image: {
        type: "symbol",
        src: "",
      },
      contenttintcolour: "labelColor",
    },
    {
      constraints: {
        size: 16,
        grid: {
          col: 10,
          row: 21,
          colspan: 2,
          rowspan: 2,
        },
      },
      id: "symbolPreview16",
      type: "imageview",
      image: {
        type: "symbol",
        src: "",
      },
      contenttintcolour: "labelColor",
    },
    {
      constraints: {
        size: 8,
        grid: {
          col: 13,
          row: 22,
          colspan: 1,
          rowspan: 1,
        },
      },
      id: "symbolPreview8",
      type: "imageview",
      image: {
        type: "symbol",
        src: "",
      },
      contenttintcolour: "labelColor",
    },
  ],
} as const satisfies View;
