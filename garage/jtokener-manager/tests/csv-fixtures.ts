import { csvHeaders } from '../src/csv.ts';
import type { Channel } from '../src/billing.ts';

export function csvRecord(channel: Channel, overrides: Record<string, string> = {}): Record<string, string> {
  const defaults: Record<Channel, Record<string, string>> = {
    bana: { '类型': '消费', '变动金额': '-0.03', '原因': 'API 调用: test-model', '请求日志 ID': 'bana-test', '时间': '2026-12-10T11:33:27+08:00' },
    xh: { '时间': '2026/12/10 09:34:51', '类型': 'usage', '模型': '', '金额': '-⚡4.3300', '说明': '实际扣费 (test-model)' },
    tyy: {
      '账期': '202612', '账单类型': '消费-使用', '官网价': '10.000000', '优惠金额': '-1.800000', '应付金额': '8.200000',
      '支付类型': '后付费', '产品名称': 'TokenHub', '计费模式': '按需', '资源ID': 'resource-test', '资源名称': '-',
      '规格': '类型:TokenHub_video_test\n计费维度:720p_token_without_video',
      '消费时间': '2026-11-30 19:00:00 - 2026-11-30 19:59:59', '交易时间': '2026-11-30 19:00:00',
      '使用量类型': '千次', '使用时长': '1', '使用量': '250.125', '计费单价': '0.04', '计费单位': '元/千tokens', '订单号': 'order-test',
    },
    jt: {
      '时间': '2026-12-12 12:00:00', '类型': '消耗', '用户': 'test-user', '令牌': 'test-token',
      '分组': 'default', '模型': 'test-model', '渠道': 'test-channel', '流': '是',
      '输入 Token': '12', '输出 Token': '3', '缓存读取': '0', '缓存写入': '0',
      '费用': '¥1.005000', '耗时': '2s', 'IP': '', '请求 ID': 'jt-test', '详情': 'quoted, "detail"\nsecond line',
    },
    myu: {
      '时间': '2026-12-12 12:00:00', '平台日志ID': 'myu-test', '用户名': 'test-user', '令牌名称': 'test-token',
      '分组': 'default', '类型': '消费', '模型名称': 'test-model', '输入tokens': '12',
      '输入（不含缓存命中）Token': '7', '输出tokens': '3', '缓存命中': '5', '缓存创建': '0', '额度': '￥-0.500000',
    },
    me: {
      '任务 / 请求ID': 'me-test', '消费密钥': 'masked-key', '消费接口': '/test', '输入消耗': '20.00',
      '输出消耗': '5.50', '总消耗': '25.50', '消费时间': '2026-12-12 12:00:00', '消费结果': 'REFUNDED', '原因': '-',
    },
  };
  return { ...defaults[channel], ...overrides };
}

export function csvText(channel: Channel, records: Record<string, string>[], headers: readonly string[] = csvHeaders[channel]): string {
  const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
  return '\uFEFF' + [headers, ...records.map(row => headers.map(name => row[name]!))]
    .map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
}
