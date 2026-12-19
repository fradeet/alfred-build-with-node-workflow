import type { AlfredUI } from 'alfred-ui-types';

// 原生 ESM 消费者可以只导入类型。
export const esmUI = {
  window: { root: { type: 'label', text: 'ESM' } },
} as const satisfies AlfredUI;
