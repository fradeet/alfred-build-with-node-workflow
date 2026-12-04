import type { AlfredUI, ReferencedAlfredUI, UIRegistry, ValueReference } from 'alfred-ui-types';
import { defineUI, defineActions } from 'alfred-ui-types';
import type { StateOf } from 'alfred-ui-types';

// 原生 ESM 消费者可以只导入类型。
export const esmUI = {
  window: { root: { type: 'label', id: 'title', text: 'ESM' } },
} as const satisfies AlfredUI;

esmUI satisfies ReferencedAlfredUI<typeof esmUI>;
export const esmGetter: ValueReference<UIRegistry<typeof esmUI>> = '{value:title.text}';
export const checkedESMUI = defineUI({ window: { root: { type: 'label', text: 'ESM' } } });
export const esmActions = defineActions<StateOf<typeof esmUI>>()({ update: { ids: { title: { text: 'Updated' } } } });
