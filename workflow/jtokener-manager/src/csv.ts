import { readFile } from 'node:fs/promises';
import { parse, CsvError } from 'csv-parse/sync';
import { InputError, validateDate } from './dates.ts';
import type { Channel } from './billing.ts';
import type { JtBillingInsert, MeBillingInsert, MyuBillingInsert } from './database.ts';

export const csvHeaders = {
  jt: ['时间', '类型', '用户', '令牌', '分组', '模型', '渠道', '流', '输入 Token', '输出 Token', '缓存读取', '缓存写入', '费用', '耗时', 'IP', '请求 ID', '详情'],
  myu: ['时间', '平台日志ID', '用户名', '令牌名称', '分组', '类型', '模型名称', '输入tokens', '输入（不含缓存命中）Token', '输出tokens', '缓存命中', '缓存创建', '额度'],
  me: ['任务 / 请求ID', '消费密钥', '消费接口', '输入消耗', '输出消耗', '总消耗', '消费时间', '消费结果', '原因'],
} as const;

export type ParsedBillingCsv =
  | { channel: 'jt'; rows: JtBillingInsert[] }
  | { channel: 'myu'; rows: MyuBillingInsert[] }
  | { channel: 'me'; rows: MeBillingInsert[] };

export function parseBillingCsv(channel: Channel, text: string): ParsedBillingCsv {
  let records: Record<string, string>[];
  try {
    records = parse(text, {
      bom: true, skip_empty_lines: true,
      columns: (headers: string[]) => {
        const names = headers.map(value => value.trim());
        const expected: readonly string[] = csvHeaders[channel];
        if (names.length !== expected.length || new Set(names).size !== names.length || !expected.every(name => names.includes(name))) {
          throw new InputError(`CSV headers do not match the selected ${channel.toUpperCase()} channel.`);
        }
        return names;
      },
    }) as Record<string, string>[];
  } catch (error) {
    if (error instanceof InputError) throw error;
    const line = error instanceof CsvError && typeof error.lines === 'number' ? ` near line ${error.lines}` : '';
    throw new InputError(`Invalid CSV structure${line}. Check column counts and quoted fields.`);
  }
  if (!records.length) throw new InputError('The CSV contains no billing records.');

  const mapRows = <T>(convert: (row: Record<string, string>, field: FieldReader) => T): T[] => records.map((row, index) => {
    const fail = (column: string, expectation: string): never => {
      throw new InputError(`CSV record ${index + 1}: ${column} ${expectation}.`);
    };
    const field: FieldReader = {
      required: column => row[column]!.trim() || fail(column, 'is required'),
      nullable: column => row[column]!.trim() || null,
      integer: column => {
        const value = row[column]!.trim();
        if (!/^\d+$/.test(value) || BigInt(value) > 2147483647n) fail(column, 'must be a nonnegative 32-bit integer');
        return Number(value);
      },
      decimal: (column, scale) => {
        const value = row[column]!.trim().replace(/^[¥￥]\s*/, '');
        if (!/^-?\d+(?:\.\d+)?$/.test(value)) fail(column, 'must be a decimal amount');
        const [whole, fraction = ''] = value.replace(/^-/, '').split('.');
        if (whole!.replace(/^0+/, '').length > 12 - scale || fraction.length > scale) fail(column, `exceeds NUMERIC(12,${scale}) precision`);
        return value;
      },
      timestamp: column => {
        const value = row[column]!.trim();
        const match = /^(\d{4}-\d{2}-\d{2}) ([0-2]\d):([0-5]\d):([0-5]\d)(?:\.\d{1,6})?$/.exec(value);
        if (!match || Number(match[2]) > 23) return fail(column, 'must be a local timestamp (YYYY-MM-DD HH:mm:ss)');
        try { validateDate(match[1]!); } catch { fail(column, 'has an invalid calendar date'); }
        return value;
      },
    };
    return convert(row, field);
  });

  if (channel === 'jt') return { channel, rows: mapRows((row, f): JtBillingInsert => {
    const type = f.required('类型');
    const tokenCount = (column: string) => row[column]!.trim() === '' ? null : f.integer(column);
    return {
      log_time: f.timestamp('时间'), type, username: row['用户']!, token_name: row['令牌']!,
      group_name: row['分组']!, model: row['模型']!, channel: row['渠道']!, stream: row['流']!,
      input_tokens: tokenCount('输入 Token'), output_tokens: tokenCount('输出 Token'),
      cache_read_tokens: tokenCount('缓存读取'), cache_write_tokens: tokenCount('缓存写入'),
      cost: row['费用']!.trim() === '' && !['消耗', '退款'].includes(type) ? null : f.decimal('费用', 6),
      duration: row['耗时']!, ip: row['IP']!, request_id: f.required('请求 ID'), detail: row['详情']!,
    };
  }) };
  if (channel === 'myu') return { channel, rows: mapRows((row, f): MyuBillingInsert => ({
    log_time: f.timestamp('时间'), log_id: f.nullable('平台日志ID'), username: row['用户名']!,
    token_name: f.nullable('令牌名称'), group_name: f.nullable('分组'), type: f.required('类型'), model: f.nullable('模型名称'),
    input_tokens: f.integer('输入tokens'), input_tokens_uncached: f.integer('输入（不含缓存命中）Token'), output_tokens: f.integer('输出tokens'),
    cache_hit_tokens: f.integer('缓存命中'), cache_creation_tokens: f.integer('缓存创建'), quota: f.decimal('额度', 6),
  })) };
  return { channel, rows: mapRows((row, f): MeBillingInsert => ({
    request_id: f.required('任务 / 请求ID'), api_key: row['消费密钥']!, endpoint: row['消费接口']!,
    input_cost: f.decimal('输入消耗', 2), output_cost: f.decimal('输出消耗', 2), total_cost: f.decimal('总消耗', 2),
    cost_time: f.timestamp('消费时间'), status: f.required('消费结果'), reason: row['原因']!,
  })) };
}

interface FieldReader {
  required(column: string): string;
  nullable(column: string): string | null;
  integer(column: string): number;
  decimal(column: string, scale: number): string;
  timestamp(column: string): string;
}

export async function readBillingCsv(channel: Channel, file: string): Promise<ParsedBillingCsv> {
  let text: string;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(await readFile(file)); }
  catch { throw new InputError('Unable to read the CSV. Select a readable UTF-8 file.'); }
  return parseBillingCsv(channel, text);
}
