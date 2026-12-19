import type { DataView } from "alfred-ui-types";

export const symbolsList = {
  constraints: {
    region: "centre",
    size: {
      height: 576,
    },
  },
  id: "symbolsList",
  type: "dataview",
  events: [
    {
      triggers: "changed",
      action: {
        type: "json",
        variables: {
          name: "{value:self.selected.name}",
          categories: "{value:self.selected.categories}",
          macOS: "{value:self.selected.macOS}",
          iOS: "{value:self.selected.iOS}",
          watchOS: "{value:self.selected.watchOS}",
          tvOS: "{value:self.selected.tvOS}",
          visionOS: "{value:self.selected.visionOS}",
        },
        src: {
          update: {
            ids: {
              symbolPreview128: {
                image: {
                  src: "{var:name}",
                },
              },
              symbolPreview64: {
                image: {
                  src: "{var:name}",
                },
              },
              symbolPreview32: {
                image: {
                  src: "{var:name}",
                },
              },
              symbolPreview16: {
                image: {
                  src: "{var:name}",
                },
              },
              symbolPreview8: {
                image: {
                  src: "{var:name}",
                },
              },
              symbolName: {
                text: "{var:name}",
              },
              symbolCategories: {
                text: "{var:categories}",
              },
              macOSAvailability: {
                text: "{var:macOS}",
              },
              iOSAvailability: {
                text: "{var:iOS}",
              },
              watchOSAvailability: {
                text: "{var:watchOS}",
              },
              tvOSAvailability: {
                text: "{var:tvOS}",
              },
              visionOSAvailability: {
                text: "{var:visionOS}",
              },
            },
          },
        },
      },
    },
    {
      triggers: "launched",
      action: {
        type: "json",
        src: {
          update: {
            ids: {
              symbolsList: {
                data: {
                  filter: {
                    type: "basic",
                    args: "match",
                    match: "{value:searchField.text}",
                    matchmode: "wordmatchanyorder",
                  },
                },
              },
            },
          },
        },
      },
    },
  ],
  data: {
    src: "{fileraw:resources/symbols.json}",
  },
  cols: 6,
  behaviour: {
    selection: {
      wrap: "vertical",
    },
  },
  cell: {
    height: 64,
    init: {
      "symbolListCell.background": null,
      "symbolCellImage.contenttintcolour": null,
      "symbolCellName.colour": "labelColor",
      "symbolCellCategories.colour": "secondaryLabelColor",
    },
    selected: {
      "symbolListCell.background": "alfredSelectedResultBackgroundColor",
      "symbolCellImage.contenttintcolour": "alfredSelectedResultTextColor",
      "symbolCellName.colour": "alfredSelectedResultTextColor",
      "symbolCellCategories.colour": "alfredSelectedResultTextColor",
    },
    root: {
      id: "symbolListCell",
      type: "view",
      layout: "stack",
      padding: 4,
      cornerradius: 8,
      components: [
        {
          id: "symbolCellImage",
          type: "imageview",
          contenttintcolour: "labelColor",
          image: {
            type: "symbol",
            src: "",
          },
        },
      ],
    },
  },
} as const satisfies DataView;
