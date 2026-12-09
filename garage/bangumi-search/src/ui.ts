import type { SchemaAlfredUI, ViewFor } from "alfred-ui-types/schema";
import { searchBar } from "./components/search-bar.ts";
import { resultsArea } from "./components/results-area.ts";
import { emptyDetailSlot } from "./components/detail-panel.ts";

const searchColumn = {
  constraints: { region: "left", size: { width: 360 } },
  type: "view",
  layout: "border",
  components: [searchBar, resultsArea],
} as const satisfies ViewFor<"border">;

export const ui = {
  log: { level: "info", internal: true },
  variablesconfig: {
    NODE_USE_ENV_PROXY: {
      default: "1",
      scriptenv: true,
      src: "variable",
    },
    HTTPS_PROXY: {
      scriptenv: true,
      src: "variable",
    },
  },
  window: {
    title: "Bangumi Search",
    size: { width: 1080, height: 640 },
    minsize: { width: 760, height: 480 },
    root: {
      type: "view",
      layout: "border",
      components: [searchColumn, emptyDetailSlot],
    },
  },
} as const satisfies SchemaAlfredUI;
