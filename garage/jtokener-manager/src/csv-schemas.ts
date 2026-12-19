import { z } from 'zod';
import { sumDecimals } from './money.ts';
import { validateDate } from './dates.ts';
import type { JtBillingInsert, MeBillingInsert, MyuBillingInsert, TyyBillingInsert, XhBillingInsert, BanaBillingInsert } from './database.ts';

const text = z.string();
const required = text.trim().min(1, 'is required');
const nullable = text.trim().transform(value => value || null);
const integer = text.trim()
  .refine(value => /^\d+$/.test(value) && BigInt(value) <= 2147483647n, 'must be a nonnegative 32-bit integer')
  .transform(Number);
const nullableInteger = text.trim().transform(value => value || null).pipe(integer.nullable());

// Keep NUMERIC values as decimal text throughout validation and accounting.
function decimal(scale: number, precision = 12) {
  return text.trim().transform(value => value.replace(/^[¥￥]\s*/, ''))
    .pipe(z.string().regex(/^-?\d+(?:\.\d+)?$/, 'must be a decimal amount'))
    .refine(value => {
      const [whole, fraction = ''] = value.replace(/^-/, '').split('.');
      return whole!.replace(/^0+/, '').length <= precision - scale && fraction.length <= scale;
    }, `exceeds NUMERIC(${precision},${scale}) precision`);
}
const billingAmount = decimal(6);
const credits = decimal(2);

const timestamp = text.trim().superRefine((value, ctx) => {
  const match = /^(\d{4}-\d{2}-\d{2}) ([0-2]\d):([0-5]\d):([0-5]\d)(?:\.\d{1,6})?$/.exec(value);
  if (!match || Number(match[2]) > 23) {
    ctx.addIssue({ code: 'custom', message: 'must be a local timestamp (YYYY-MM-DD HH:mm:ss)' });
    return;
  }
  try { validateDate(match[1]!); }
  catch { ctx.addIssue({ code: 'custom', message: 'has an invalid calendar date' }); }
});

export const jtCsvRowSchema = z.object({
  '时间': timestamp, '类型': required, '用户': text, '令牌': text, '分组': text,
  '模型': text, '渠道': text, '流': text,
  '输入 Token': nullableInteger, '输出 Token': nullableInteger,
  '缓存读取': nullableInteger, '缓存写入': nullableInteger,
  '费用': text, '耗时': text, 'IP': text, '请求 ID': required, '详情': text,
}).transform((row, ctx) => {
  const amount = row['费用'].trim() === '' && !['消耗', '退款'].includes(row['类型'])
    ? { success: true as const, data: null } : billingAmount.safeParse(row['费用']);
  if (!amount.success) {
    for (const issue of amount.error.issues) ctx.addIssue({ code: 'custom', path: ['费用'], message: issue.message });
    return z.NEVER;
  }
  return {
    log_time: row['时间'], type: row['类型'], username: row['用户'], token_name: row['令牌'],
    group_name: row['分组'], model: row['模型'], channel: row['渠道'], stream: row['流'],
    input_tokens: row['输入 Token'], output_tokens: row['输出 Token'],
    cache_read_tokens: row['缓存读取'], cache_write_tokens: row['缓存写入'],
    cost: amount.data, duration: row['耗时'], ip: row['IP'], request_id: row['请求 ID'], detail: row['详情'],
  } satisfies JtBillingInsert;
});

export const myuCsvRowSchema = z.object({
  '时间': timestamp, '平台日志ID': nullable, '用户名': text, '令牌名称': nullable,
  '分组': nullable, '类型': required, '模型名称': nullable,
  '输入tokens': integer, '输入（不含缓存命中）Token': integer, '输出tokens': integer,
  '缓存命中': integer, '缓存创建': integer, '额度': billingAmount,
}).transform(row => ({
  log_time: row['时间'], log_id: row['平台日志ID'], username: row['用户名'],
  token_name: row['令牌名称'], group_name: row['分组'], type: row['类型'], model: row['模型名称'],
  input_tokens: row['输入tokens'], input_tokens_uncached: row['输入（不含缓存命中）Token'], output_tokens: row['输出tokens'],
  cache_hit_tokens: row['缓存命中'], cache_creation_tokens: row['缓存创建'], quota: row['额度'],
} satisfies MyuBillingInsert));

export const meCsvRowSchema = z.object({
  '任务 / 请求ID': required, '消费密钥': text, '消费接口': text,
  '输入消耗': credits, '输出消耗': credits, '总消耗': credits,
  '消费时间': timestamp, '消费结果': required, '原因': text,
}).transform(row => ({
  request_id: row['任务 / 请求ID'], api_key: row['消费密钥'], endpoint: row['消费接口'],
  input_cost: row['输入消耗'], output_cost: row['输出消耗'], total_cost: row['总消耗'],
  cost_time: row['消费时间'], status: row['消费结果'], reason: row['原因'],
} satisfies MeBillingInsert));

export const billingPeriodSchema = text.trim().regex(/^[1-9]\d{3}(?:0[1-9]|1[0-2])$/, 'must be a billing period (YYYYMM)');
const tyyNumber = decimal(6, 20);
const usagePeriod = text.trim().transform((value, ctx) => {
  const parts = value.split(/\s+-\s+/);
  const start = timestamp.safeParse(parts[0]);
  const end = timestamp.safeParse(parts[1]);
  if (parts.length !== 2 || !start.success || !end.success || start.data > end.data) {
    ctx.addIssue({ code: 'custom', message: 'must be a valid local start - end timestamp interval' });
    return z.NEVER;
  }
  return { start: start.data, end: end.data };
});

export const tyyCsvRowSchema = z.object({
  '账期': billingPeriodSchema, '账单类型': z.enum(['消费-使用']),
  '官网价': tyyNumber, '优惠金额': tyyNumber, '应付金额': tyyNumber,
  '支付类型': text, '产品名称': required, '计费模式': text,
  '资源ID': required, '资源名称': text, '规格': text,
  '消费时间': usagePeriod, '交易时间': timestamp, '使用量类型': text,
  '使用时长': tyyNumber, '使用量': tyyNumber, '计费单价': tyyNumber, '计费单位': text, '订单号': text,
}).transform(row => ({
  billing_period: row['账期'], bill_type: row['账单类型'], list_price: row['官网价'],
  discount_amount: row['优惠金额'], payable_amount: row['应付金额'], payment_type: row['支付类型'],
  product_name: row['产品名称'], billing_mode: row['计费模式'], resource_id: row['资源ID'],
  resource_name: row['资源名称'], specification: row['规格'], usage_start: row['消费时间'].start,
  usage_end: row['消费时间'].end, transaction_time: row['交易时间'], usage_type: row['使用量类型'],
  usage_duration: row['使用时长'], usage_quantity: row['使用量'], unit_price: row['计费单价'],
  billing_unit: row['计费单位'], order_no: row['订单号'],
} satisfies TyyBillingInsert));

const xhTimestamp = text.trim().transform(value => {
  const match = /^(\d{4})\/(\d{1,2})\/(\d{1,2}) (\d{1,2}):(\d{2}):(\d{2})$/.exec(value);
  return match ? `${match[1]}-${match[2]!.padStart(2, '0')}-${match[3]!.padStart(2, '0')} ${match[4]!.padStart(2, '0')}:${match[5]}:${match[6]}` : value;
}).pipe(timestamp);
const xhAmount = text.trim().pipe(z.string().regex(/^[+-]?⚡?\d+(?:\.\d+)?$/, 'must be a signed lightning amount'))
  .transform(value => value.replace('⚡', '').replace(/^\+/, '')).pipe(decimal(6, 20))
  .transform(value => sumDecimals([value, '0.000000']));

export const xhCsvRowSchema = z.object({
  '时间': xhTimestamp, '类型': z.enum(['usage', 'unfreeze']), '模型': text, '金额': xhAmount, '说明': text,
}).transform((row, ctx) => {
  if ((row['类型'] === 'usage' && BigInt(row['金额'].replace('.', '')) > 0n)
    || (row['类型'] === 'unfreeze' && BigInt(row['金额'].replace('.', '')) < 0n)) {
    ctx.addIssue({ code: 'custom', path: ['金额'], message: 'must be nonpositive for usage and nonnegative for unfreeze' });
    return z.NEVER;
  }
  return { log_time: row['时间'], type: row['类型'], model: row['模型'], amount: row['金额'], detail: row['说明'] } satisfies XhBillingInsert;
});

const banaTimestamp = text.trim().transform((value, ctx) => {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match || !timestamp.safeParse(`${match[1]} ${match[2]}${match[3] ?? ''}`).success) {
    ctx.addIssue({ code: 'custom', message: 'must be an ISO timestamp with an explicit timezone' });
    return z.NEVER;
  }
  const offset = match[4]!;
  if (offset !== 'Z' && (Number(offset.slice(1, 3)) > 23 || Number(offset.slice(4)) > 59)) {
    ctx.addIssue({ code: 'custom', message: 'must have a valid timezone offset' });
    return z.NEVER;
  }
  const instant = Date.parse(`${match[1]}T${match[2]}${offset}`);
  if (!Number.isFinite(instant)) {
    ctx.addIssue({ code: 'custom', message: 'must be a valid timestamp' });
    return z.NEVER;
  }
  // Move to Shanghai wall time independently of the process/database timezone.
  // Keep fractional seconds separately so microseconds are never truncated.
  const local = new Date(instant + 8 * 3600000).toISOString().slice(0, 19).replace('T', ' ');
  return `${local}${(match[3] ?? '').replace(/0+$/, '').replace(/\.$/, '')}`;
}).pipe(timestamp);

export const banaCsvRowSchema = z.object({
  '类型': z.literal('消费'), '变动金额': decimal(6, 20).transform(value => sumDecimals([value, '0.000000'])),
  '原因': text, '请求日志 ID': required, '时间': banaTimestamp,
}).transform(row => ({
  log_time: row['时间'], type: row['类型'], amount: row['变动金额'], reason: row['原因'], request_id: row['请求日志 ID'],
} satisfies BanaBillingInsert));
