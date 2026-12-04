'use strict';

/** Compile-time checks live in strict.d.ts; keep the original object at runtime. */
function defineUI(ui) {
  return ui;
}

defineUI.withReferences = function withReferences() {
  return defineUI;
};
defineUI.withContract = function withContract() {
  return defineUI;
};

function defineActions() {
  return function identity(commands) { return commands; };
}

exports.defineUI = defineUI;
exports.defineActions = defineActions;
