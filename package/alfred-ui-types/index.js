'use strict';

/** Compile-time checks live in context/strict.d.ts; keep the original object at runtime. */
function defineUI(ui) {
  return ui;
}

defineUI.withReferences = function withReferences() {
  return defineUI;
};

exports.defineUI = defineUI;
