import type { AlfredUI } from 'alfred-ui-types';

// CommonJS 消费者同样使用普通 import type，无需额外模块解析属性。
export const commonJSUI = {
  window: { root: { type: 'label', text: 'CommonJS' } },
} as const satisfies AlfredUI;
