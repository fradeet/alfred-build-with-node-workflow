import assert from 'node:assert/strict';
import test from 'node:test';
import { ui } from '../src/ui.ts';
import { csvInspectStarted, csvPrepared, csvSourceChanged, importStarted, importFailed, importCompleted, loading, reportFailed } from '../src/feedback.ts';
import { uiError } from '../src/ui-messages.ts';
import { expandTemplates } from './ui-templates.ts';

const root = expandTemplates(ui.window.root, ui.templates);

// Apply the documented variables-before-updates contract to a persistent UI
// session, including placeholders returned by the bundled scripts.
function session() {
  const variables: Record<string, unknown> = { ...ui.variables };
  const components = new Map<string, any>();
  function walk(value: any): void {
    if (!value || typeof value !== 'object') return;
    if (value.id) components.set(value.id, structuredClone(value));
    if (value.components) value.components.forEach(walk);
  }
  walk(root);
  function expand(value: any): any {
    if (typeof value === 'string') {
      const match = /^\{var:(.+)\}$/.exec(value);
      return match ? variables[match[1]!] : value;
    }
    if (Array.isArray(value)) return value.map(expand);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, expand(v)]));
    return value;
  }
  function apply(action: any) {
    Object.assign(variables, action.variables);
    for (const [id, update] of Object.entries(action.update?.ids ?? {})) {
      assert.ok(components.has(id), `Missing UI component: ${id}`);
      Object.assign(components.get(id), expand(update));
    }
  }
  return { components, variables, apply };
}

test('file validation gates import across queries, source changes, failures and completion', () => {
  const { components, variables, apply } = session();
  const confirm = () => components.get('importConfirmButton');
  assert.equal(confirm().enabled, false);
  apply(loading('today'));
  apply(reportFailed('数据库未配置'));
  assert.equal(confirm().enabled, false);
  apply(csvInspectStarted());
  assert.equal(confirm().enabled, false);
  apply(csvPrepared('tyy', '/tmp/完整账单.csv', 12, ['202612', '202611']));
  assert.equal(confirm().enabled, true);
  assert.equal(confirm().text, '替换所选账期');
  assert.equal(components.get('importPeriodRow').hidden, false);
  assert.equal(components.get('importPeriod').enabled, true);
  assert.equal(components.get('importFile').text, '完整账单.csv · 12 笔记录');
  apply(loading());
  assert.equal(confirm().enabled, false);
  apply(reportFailed('查询失败'));
  assert.equal(confirm().enabled, true);
  assert.equal(confirm().text, '替换所选账期');
  apply(csvSourceChanged());
  assert.equal(confirm().enabled, false);
  assert.equal(variables.import_ready_file, '');
  assert.equal(components.get('importPeriodRow').hidden, true);
  apply(csvPrepared('bana', '/tmp/余额.xlsx', 3, [], 2));
  assert.equal(components.get('importPeriodRow').hidden, true);
  assert.equal(components.get('importPeriod').enabled, false);
  assert.match(components.get('importStatus').text, /已排除 2 笔/);
  apply(importStarted());
  assert.equal(confirm().text, '导入中…');
  assert.equal(components.get('importButton').text, '选择文件…');
  apply(importFailed('导入失败'));
  assert.equal(confirm().enabled, false);
  assert.equal(variables.import_ready_file, '');
  apply(csvPrepared('bana', '/tmp/余额.xlsx', 3, []));
  apply(importCompleted({ channel: 'bana', records: 3, inserted: 3, skipped: 0 }));
  assert.equal(confirm().enabled, false);
  apply(reportFailed('刷新失败'));
  assert.equal(confirm().enabled, false);
  assert.match(components.get('importStatus').text, /已导入 3 笔/);
});

test('management navigation hides the entire report and returns without losing file selection', () => {
  const { components, apply } = session();
  const pages: any[] = root.components;
  const report = pages.find(page => page.id === 'reportPage')!;
  function findButton(value: any, text: string): any {
    if (value.type === 'button' && value.text === text) return value;
    return value.components?.map((child: any) => findButton(child, text)).find(Boolean);
  }
  for (const [text, id] of [['导入数据…', 'importPanel'], ['查看映射', 'mappingPanel'], ['计算说明', 'detailsPanel']]) {
    apply(findButton(report, text!).events[0].action.src);
    for (const page of pages) assert.equal(components.get(page.id).hidden, page.id !== id);
    apply(csvPrepared('jt', '/tmp/账单.csv', 10, []));
    apply(findButton(pages.find(page => page.id === id), '返回报表').events[0].action.src);
    assert.equal(components.get('reportPage').hidden, false);
    assert.equal(components.get('importFile').text, '账单.csv · 10 笔记录');
  }
});

test('Excel and mapping validation errors are presented in Chinese', () => {
  for (const message of [
    'Bana Excel must contain the 余额明细 worksheet.',
    'Unable to parse Bana Excel. Select a valid .xlsx balance-log export.',
    'Excel import is supported only for Bana. Select the matching CSV for other sources.',
    'Excel record 2: amount exceeds six decimal places.',
    'Excel record 3: unexpected column count.',
    'Excel record 4: 变动金额 must be a decimal.',
    'Excel headers do not match the selected BANA channel.',
    'Channel mappings line 2: Use one upstream per line: myu=9,12, me=3, tyy=15, xh=20 or bana=21.',
  ]) {
    const translated = uiError(message);
    assert.notEqual(translated, message);
    assert.match(translated, /[\u4e00-\u9fff]/);
  }
});
