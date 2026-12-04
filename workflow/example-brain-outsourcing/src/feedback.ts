import { defineActions } from 'alfred-ui-types';
import type { JSONActions, StateOf } from 'alfred-ui-types';
import type { ui } from './ui.ts';
import { question } from './history.ts';

// Feedback targets are checked against the actual initial component tree.
const defineFeedback = defineActions<StateOf<typeof ui>>();

export function ready(text: string, clearPrompt = true): JSONActions {
  return defineFeedback({
    pulse: { interval: 0 },
    variables: { stop_streaming: false, stream_id: null },
    update: { ids: {
      chatArea: { text, behaviour: { mode: 'replacelast', scroll: 'end' } },
      submitPromptButton: {
        image: { type: 'symbol', src: 'arrow.up.circle.fill' },
        events: [{ triggers: 'actioned', action: '{var:submit_prompt}' }],
      },
      newChatButton: { enabled: true }, deleteAllButton: { enabled: true },
      chatList: { enabled: true },
      promptField: { enabled: true, focus: true, ...(clearPrompt ? { text: '' } : {}) },
    } },
  });
}

export function submissionFailed(text: string): JSONActions {
  // No response fragment exists yet, so do not use ready() / replacelast here.
  return defineFeedback({
    sound: { src: 'Basso' },
    variables: { submission_followup: {} },
    update: { ids: {
      chatArea: { text: `\n\n${text}`, behaviour: { mode: 'append', scroll: 'end' } },
      promptField: { focus: true },
    } },
  });
}

export function streaming(chatFile: string, streamId: string, prompt: string, newChat: boolean): JSONActions {
  return defineFeedback({
    pulse: { interval: 0.1 },
    variables: {
      current_chat_file: chatFile, stream_id: streamId, stop_streaming: false,
      // The next UI action appends this separately, making only the answer replaceable.
      submission_followup: { update: { ids: {
        chatArea: { behaviour: { mode: 'append' }, text: '…' },
      } } },
    },
    update: { ids: {
      chatArea: { behaviour: { mode: 'append' }, text: `\n\n${question(prompt)}\n\n` },
      submitPromptButton: {
        image: { type: 'symbol', src: 'stop.circle.fill' },
        events: [{ triggers: 'actioned', action: { type: 'json', src: { variables: { stop_streaming: true } } } }],
      },
      newChatButton: { enabled: false }, deleteAllButton: { enabled: false },
      chatList: {
        enabled: false,
        ...(newChat ? { data: { modify: { insert: { position: 'before', src: [{ uid: chatFile, 'chatName.text': prompt }] } } } } : {}),
      },
      promptField: { enabled: false },
    } },
  });
}
