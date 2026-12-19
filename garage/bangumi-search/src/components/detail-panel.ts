import type { ViewFor } from 'alfred-ui-types/schema';

// The empty slot keeps the detail panel's ID reserved so the response of the
// first selection can use replace without removing a component that may not
// exist yet.
export const emptyDetailSlot = {
  constraints: { region: 'centre' },
  id: 'detailSlot',
  type: 'view',
} as const satisfies ViewFor<'stack'>;

export function detailPanel(url: string): ViewFor<'border'> {
  return {
    constraints: { region: 'centre' },
    id: 'detailSlot',
    type: 'view',
    layout: 'border',
    components: [
      {
        constraints: { region: 'top' },
        id: 'openInBrowserButton',
        type: 'button',
        text: '用浏览器打开',
        image: { type: 'symbol', src: 'safari' },
        events: [{
          triggers: 'actioned',
          action: {
            type: 'json',
            variables: { url: '{value:subjectWeb.src}' },
            src: { open: { type: 'url', src: '{var:url}' } },
          },
        }],
      },
      {
        constraints: { region: 'centre' },
        id: 'subjectWeb',
        type: 'webkitview',
        src: url,
      },
    ],
  };
}
