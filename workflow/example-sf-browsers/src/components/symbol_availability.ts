import type { View } from "alfred-ui-types";

export const symbolAvailability = {
  type: "view",
  layout: "flex",
  cols: 3,
  rows: 5,
  spacing: 8,
  components: [
    {
      constraints: {
        grid: {
          col: 0,
          row: 0,
        },
      },
      type: "imageview",
      image: {
        type: "symbol",
        src: "macbook",
      },
      contenttintcolour: "labelColor",
    },
    {
      constraints: {
        grid: {
          col: 1,
          row: 0,
        },
      },
      type: "label",
      text: "macOS",
    },
    {
      constraints: {
        grid: {
          col: 2,
          row: 0,
          colweight: 1,
        },
      },
      id: "macOSAvailability",
      type: "label",
    },
    {
      constraints: {
        grid: {
          col: 0,
          row: 1,
        },
      },
      type: "imageview",
      image: {
        type: "symbol",
        src: "iphone",
      },
      contenttintcolour: "labelColor",
    },
    {
      constraints: {
        grid: {
          col: 1,
          row: 1,
        },
      },
      type: "label",
      text: "iOS",
    },
    {
      constraints: {
        grid: {
          col: 2,
          row: 1,
        },
      },
      id: "iOSAvailability",
      type: "label",
    },
    {
      constraints: {
        grid: {
          col: 0,
          row: 2,
        },
      },
      type: "imageview",
      image: {
        type: "symbol",
        src: "applewatch",
      },
      contenttintcolour: "labelColor",
    },
    {
      constraints: {
        grid: {
          col: 1,
          row: 2,
        },
      },
      type: "label",
      text: "watchOS",
    },
    {
      constraints: {
        grid: {
          col: 2,
          row: 2,
        },
      },
      id: "watchOSAvailability",
      type: "label",
    },
    {
      constraints: {
        grid: {
          col: 0,
          row: 3,
        },
      },
      type: "imageview",
      image: {
        type: "symbol",
        src: "appletv",
      },
      contenttintcolour: "labelColor",
    },
    {
      constraints: {
        grid: {
          col: 1,
          row: 3,
        },
      },
      type: "label",
      text: "tvOS",
    },
    {
      constraints: {
        grid: {
          col: 2,
          row: 3,
        },
      },
      id: "tvOSAvailability",
      type: "label",
    },
    {
      constraints: {
        grid: {
          col: 0,
          row: 4,
        },
      },
      type: "imageview",
      image: {
        type: "symbol",
        src: "vision.pro",
      },
      contenttintcolour: "labelColor",
    },
    {
      constraints: {
        grid: {
          col: 1,
          row: 4,
        },
      },
      type: "label",
      text: "visionOS",
    },
    {
      constraints: {
        grid: {
          col: 2,
          row: 4,
        },
      },
      id: "visionOSAvailability",
      type: "label",
    },
  ],
} as const satisfies View;
