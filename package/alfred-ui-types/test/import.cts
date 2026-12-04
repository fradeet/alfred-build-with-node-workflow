import type { AlfredUI, ReferencedAlfredUI, UIRegistry, ValueReference } from 'alfred-ui-types';
import { defineUI, defineActions } from 'alfred-ui-types';
import type { StateOf } from 'alfred-ui-types';

// CommonJS 消费者同样使用普通 import type，无需额外模块解析属性。
export const commonJSUI = {
  window: { root: { type: 'label', id: 'title', text: 'CommonJS' } },
} as const satisfies AlfredUI;

commonJSUI satisfies ReferencedAlfredUI<typeof commonJSUI>;
export const commonJSGetter: ValueReference<UIRegistry<typeof commonJSUI>> = '{value:title.text}';
export const checkedCommonJSUI = defineUI({ window: { root: { type: 'label', text: 'CommonJS' } } });
export const commonJSActions = defineActions<StateOf<typeof commonJSUI>>()({ update: { ids: { title: { text: 'Updated' } } } });
