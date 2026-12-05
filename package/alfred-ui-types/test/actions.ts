import type { Action, JSONActions } from 'alfred-ui-types/schema';

const actions = [
  { type: 'log', args: ['Message', '{var:state}'] },
  { type: 'script', src: './scripts/action.js', args: ['{value:self.text}', ['nested']], async: true },
  { type: 'json', src: './actions/reset.json' },
  { type: 'function', src: 'browser', args: ['back', 'reload'] },
  { type: 'function', src: '{var:target}', args: '{value:picker.selected.value}' },
  { type: 'function', src: 'picker', args: 'select{var:direction}' },
  {
    type: 'json',
    variables: { captured: '{value:input.text}' },
    src: { speak: { text: '{var:captured}' } },
  },
] as const satisfies readonly Action[];

// 所有 JSON 命令以及嵌套命令、动态参数、数据增量更新均可用于脚本返回值。
export const response = {
  variables: { loading: false, numbers: [1, 2, 3] },
  pulse: { interval: 0 },
  remove: { ids: ['old'] },
  insert: { ids: { container: [{ type: 'label', text: 'New' }] } },
  update: {
    relayout: true,
    ids: {
      title: { text: 'Changed', colour: 'systemRedColor' },
      log: { text: 'Next', behaviour: { mode: 'append' } },
      results: {
        data: {
          modify: {
            insert: { position: 'before', uid: 'one', src: [{ uid: 'new', label: 'New' }] },
            replace: { srcmap: { two: { label: 'Updated' } } },
            delete: { uids: ['three'], autoselect: false },
          },
        },
      },
    },
  },
  replace: { retainids: true, ids: { old: { type: 'textarea', text: 'Replacement' } } },
  sheet: { id: 'settings', closeonescape: false, root: { type: 'label', text: 'Settings' } },
  share: { type: 'url', src: ['https://example.com'] },
  sound: { src: 'Glass' },
  speak: { text: 'Done' },
  copy: { type: 'file', src: ['~/Desktop/one.txt', '~/Desktop/two.txt'] },
  open: { type: 'url', src: 'https://example.com' },
  opendialog: {
    filetypes: 'public.image',
    multiselect: true,
    setvariable: 'files',
    action: { type: 'json', src: { open: { type: 'file', src: '{var:files}' } } },
  },
  window: { resize: { width: 'auto', height: null } },
  notification: { post: [{ uid: 'done', title: 'Done', text: 'Finished' }], remove: 'old' },
  functions: { ids: { picker: ['selectfirst', 'selectnext'], editor: 'caretend' } },
  popupmenu: { src: 'menu', menu: [{ text: 'Done', state: 'on' }, { type: 'separator' }] },
  finish: {
    args: ['{value:input.text}', ['nested']],
    flattenarrayargs: true,
    variables: { selected: '{var:selected}' },
  },
} as const satisfies JSONActions;

const closeSheet: JSONActions = { sheet: { close: 'settings' } };
const placeholderCommand: JSONActions = { update: '{file:updates.json}' };
const emptyResponse: JSONActions = {};

// @ts-expect-error script src 必填。
const missingScript: Action = { type: 'script' };
// @ts-expect-error script 的 src 不能是 JSON 命令对象。
const invalidScript: Action = { type: 'script', src: { sound: { src: 'Glass' } } };
// @ts-expect-error function args 应为已知函数或完整动态占位符。
const invalidFunction: Action = { type: 'function', src: 'editor', args: 'carettend' };
// @ts-expect-error event action 不能直接当成 JSON 命令集合。
const wrongLayer: JSONActions = { type: 'script', src: './script.js' };
// @ts-expect-error 替换必须给完整组件，而不是没有种类的标签属性。
const replacementWithoutType: JSONActions = { replace: { ids: { title: { text: 'Wrong' } } } };
// @ts-expect-error insert 的每个目标必须对应组件数组。
const invalidInsert: JSONActions = { insert: { ids: { parent: { type: 'label' } } } };
// @ts-expect-error 更新属性应有正确的基础类型。
const invalidProgress: JSONActions = { update: { ids: { progress: { progress: 'half' } } } };
// @ts-expect-error 不支持的剪贴板类型。
const invalidCopy: JSONActions = { copy: { type: 'image', src: 'image.png' } };
// @ts-expect-error copy 的 src 必填。
const missingCopy: JSONActions = { copy: { type: 'text' } };
// @ts-expect-error 朗读文本必填。
const missingSpeech: JSONActions = { speak: {} };
// @ts-expect-error open 的内容类型必填。
const missingOpenType: JSONActions = { open: { src: 'https://example.com' } };
// @ts-expect-error JSON 命令名称应准确。
const misspelledCommand: JSONActions = { notfication: {} };

void [actions, response, closeSheet, placeholderCommand, emptyResponse, missingScript,
  invalidScript, invalidFunction, wrongLayer, replacementWithoutType, invalidInsert,
  invalidProgress, invalidCopy, missingCopy, missingSpeech, missingOpenType, misspelledCommand];
