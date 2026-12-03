import type { ScriptFilter } from 'alfred-types';
import type { TaskPage } from '../api/tasks.ts';

const statusLabels: Record<string, string> = {
  NOT_START: '未开始', SUBMITTED: '已提交', QUEUED: '排队中', IN_PROGRESS: '进行中',
  SUCCESS: '成功', FAILURE: '失败', UNKNOWN: '未知',
};

function dateLabel(timestamp: number): string {
  if (timestamp === 0) return '—';
  const date = new Date(timestamp * 1000);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('zh-CN', { hour12: false });
}

export function taskFeedback(page: TaskPage): ScriptFilter {
  if (!page.items.length) {
    return {
      cache: { seconds: 0 },
      items: [{ title: '没有找到任务日志', subtitle: '请检查完整任务 ID、筛选条件或页码。', valid: false }],
    };
  }
  return {
    skipknowledge: true,
    cache: { seconds: 0 },
    items: page.items.map((task) => {
      const status = statusLabels[task.status] ?? task.status;
      const user = task.username || `#${task.user_id}`;
      const detail = [
        `任务 ID：${task.task_id}`,
        `状态：${status}（${task.status}） · ${task.progress || '—'}`,
        `平台：${task.platform || '—'} · 操作：${task.action || '未提供'}`,
        `用户：${user}（#${task.user_id}） · 渠道：#${task.channel_id}`,
        `提交：${dateLabel(task.submit_time)}`,
        `开始：${dateLabel(task.start_time)}`,
        `完成：${dateLabel(task.finish_time)}`,
        ...(task.fail_reason ? [`失败原因：${task.fail_reason}`] : []),
      ].join('\n');
      return {
        uid: `task-${task.id}`,
        title: `${status} · ${task.progress || '—'} · ${task.task_id}`,
        subtitle: [
          task.platform || '未知平台', `用户 ${user}`, `渠道 #${task.channel_id}`,
          dateLabel(task.submit_time),
          ...(task.fail_reason ? [`失败原因：${task.fail_reason.replace(/\s+/g, ' ')}`] : []),
          `第 ${page.page} 页 · 共 ${page.total} 条`,
        ].join(' · '),
        arg: task.task_id,
        text: { copy: task.task_id, largetype: detail },
      };
    }),
  };
}

export function errorFeedback(message: string): ScriptFilter {
  return {
    cache: { seconds: 0 },
    items: [{ title: '无法获取任务日志', subtitle: message, valid: false }],
  };
}
