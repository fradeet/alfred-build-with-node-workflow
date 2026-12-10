import { readFile } from 'node:fs/promises';
import { parse, CsvError } from 'csv-parse/sync';
import { z } from 'zod';
import { InputError } from './dates.ts';
import { jtCsvRowSchema, myuCsvRowSchema, meCsvRowSchema, tyyCsvRowSchema, xhCsvRowSchema, banaCsvRowSchema } from './csv-schemas.ts';
import type { Channel } from './billing.ts';

export const csvHeaders = {
  bana: ['类型', '变动金额', '原因', '请求日志 ID', '时间'],
  xh: ['时间', '类型', '模型', '金额', '说明'],
  tyy: ['账期', '账单类型', '官网价', '优惠金额', '应付金额', '支付类型', '产品名称', '计费模式', '资源ID', '资源名称', '规格', '消费时间', '交易时间', '使用量类型', '使用时长', '使用量', '计费单价', '计费单位', '订单号'],
  jt: ['时间', '类型', '用户', '令牌', '分组', '模型', '渠道', '流', '输入 Token', '输出 Token', '缓存读取', '缓存写入', '费用', '耗时', 'IP', '请求 ID', '详情'],
  myu: ['时间', '平台日志ID', '用户名', '令牌名称', '分组', '类型', '模型名称', '输入tokens', '输入（不含缓存命中）Token', '输出tokens', '缓存命中', '缓存创建', '额度'],
  me: ['任务 / 请求ID', '消费密钥', '消费接口', '输入消耗', '输出消耗', '总消耗', '消费时间', '消费结果', '原因'],
} as const;

export type ParsedBillingCsv =
  | { channel: 'jt'; rows: z.infer<typeof jtCsvRowSchema>[] }
  | { channel: 'myu'; rows: z.infer<typeof myuCsvRowSchema>[] }
  | { channel: 'me'; rows: z.infer<typeof meCsvRowSchema>[] }
  | { channel: 'tyy'; rows: z.infer<typeof tyyCsvRowSchema>[] }
  | { channel: 'xh'; rows: z.infer<typeof xhCsvRowSchema>[] }
  | { channel: 'bana'; rows: z.infer<typeof banaCsvRowSchema>[]; excluded?: number };

export function parseBillingCsv(channel: Channel, text: string): ParsedBillingCsv {
  let records: unknown[];
  try {
    records = parse(text, {
      bom: true, skip_empty_lines: true,
      columns: (headers: string[]) => {
        return validateBillingHeaders(channel, headers);
      },
    });
  } catch (error) {
    if (error instanceof InputError) throw error;
    const line = error instanceof CsvError && typeof error.lines === 'number' ? ` near line ${error.lines}` : '';
    throw new InputError(`Invalid CSV structure${line}. Check column counts and quoted fields.`);
  }
  return parseBillingRecords(channel, records);
}

export function parseBillingRecords(channel: Channel, records: unknown[], format = 'CSV'): ParsedBillingCsv {
  if (!records.length) throw new InputError(`The ${format} contains no billing records.`);

  let excluded = 0;
  const mapRows = <T>(schema: z.ZodType<T>): T[] => records.flatMap((row, index) => {
    if (channel === 'bana' && row && typeof row === 'object' && '类型' in row && ['充值', '其他'].includes(String(row['类型']))) {
      excluded += 1;
      return [];
    }
    const result = schema.safeParse(row);
    if (!result.success) {
      const issue = result.error.issues[0]!;
      // Schema messages contain expectations only, never the billing values.
      throw new InputError(`${format} record ${index + 1}: ${issue.path.join('.')} ${issue.message}.`);
    }
    return [result.data];
  });

  if (channel === 'bana') {
    const rows = mapRows(banaCsvRowSchema);
    return { channel, rows, ...(excluded ? { excluded } : {}) };
  }
  if (channel === 'xh') return { channel, rows: mapRows(xhCsvRowSchema) };
  if (channel === 'tyy') return { channel, rows: mapRows(tyyCsvRowSchema) };
  if (channel === 'jt') return { channel, rows: mapRows(jtCsvRowSchema) };
  if (channel === 'myu') return { channel, rows: mapRows(myuCsvRowSchema) };
  return { channel, rows: mapRows(meCsvRowSchema) };
}

export async function readBillingCsv(channel: Channel, file: string): Promise<ParsedBillingCsv> {
  let text: string;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(await readFile(file)); }
  catch { throw new InputError('Unable to read the CSV. Select a readable UTF-8 file.'); }
  return parseBillingCsv(channel, text);
}

export function validateBillingHeaders(channel: Channel, headers: string[], format = 'CSV'): string[] {
  const names = headers.map(value => value.trim());
  const expected: readonly string[] = csvHeaders[channel];
  if (new Set(names).size !== names.length || !expected.every(name => names.includes(name))) {
    throw new InputError(`${format} headers do not match the selected ${channel.toUpperCase()} channel.`);
  }
  return names;
}
