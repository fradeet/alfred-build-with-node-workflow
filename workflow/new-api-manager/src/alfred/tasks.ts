import type { ScriptFilter } from 'alfred-types';
import type { TaskPage } from '../api/tasks.ts';

const statusLabels: Record<string, string> = {
  NOT_START: 'Not started', SUBMITTED: 'Submitted', QUEUED: 'Queued', IN_PROGRESS: 'In progress',
  SUCCESS: 'Succeeded', FAILURE: 'Failed', UNKNOWN: 'Unknown',
};

function dateLabel(timestamp: number): string {
  if (timestamp === 0) return '—';
  const date = new Date(timestamp * 1000);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('en-GB', { hour12: false });
}

export function taskFeedback(page: TaskPage): ScriptFilter {
  if (!page.items.length) {
    return {
      cache: { seconds: 0 },
      items: [{ title: 'No task logs found', subtitle: 'Check the full task ID, filters, or page number.', valid: false }],
    };
  }
  return {
    skipknowledge: true,
    cache: { seconds: 0 },
    items: page.items.map((task) => {
      const status = statusLabels[task.status] ?? task.status;
      const user = task.username || `#${task.user_id}`;
      const plugin = task.admin_info?.task_plugin?.name?.trim() || 'Unknown plugin';
      const detail = [
        `Task ID: ${task.task_id}`,
        `Status: ${status} (${task.status}) · ${task.progress || '—'}`,
        `Platform: ${task.platform || '—'} · Action: ${task.action || 'Not provided'}`,
        `Plugin: ${plugin}`,
        `User: ${user} (#${task.user_id}) · Channel: #${task.channel_id}`,
        `Submitted: ${dateLabel(task.submit_time)}`,
        `Started: ${dateLabel(task.start_time)}`,
        `Finished: ${dateLabel(task.finish_time)}`,
        ...(task.fail_reason ? [`Failure reason: ${task.fail_reason}`] : []),
      ].join('\n');
      return {
        uid: `task-${task.id}`,
        title: `${task.status === 'FAILURE' ? '🔴' : task.status === 'SUCCESS' ? '🟢' : '🟡'} ${plugin}`,
        subtitle: [
          user, dateLabel(task.submit_time),
          ...(task.fail_reason ? [`Failure reason: ${task.fail_reason.replace(/\s+/g, ' ')}`] : []),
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
    items: [{ title: 'Unable to load task logs', subtitle: message, valid: false }],
  };
}
