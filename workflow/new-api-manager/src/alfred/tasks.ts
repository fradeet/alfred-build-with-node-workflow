import type { ScriptFilter } from 'alfred-types';
import type { Task, TaskPage } from '../api/tasks.ts';

const statusLabels: Record<string, string> = {
  NOT_START: 'Not started', SUBMITTED: 'Submitted', QUEUED: 'Queued', IN_PROGRESS: 'In progress',
  SUCCESS: 'Succeeded', FAILURE: 'Failed', UNKNOWN: 'Unknown',
};

function dateLabel(timestamp: number): string {
  if (timestamp === 0) return '—';
  const date = new Date(timestamp * 1000);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('en-GB', { hour12: false });
}

function durationLabel(task: Task, now: number): string {
  const terminal = task.status === 'SUCCESS' || task.status === 'FAILURE';
  const end = task.finish_time || (terminal ? 0 : now);
  if (task.submit_time === 0 || end < task.submit_time) return '—';
  const total = Math.floor(end - task.submit_time);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total % 3600 / 60);
  const seconds = total % 60;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

export function taskFeedback(page: TaskPage): ScriptFilter {
  if (!page.items.length) {
    return {
      cache: { seconds: 0 },
      items: [{ title: 'No task logs found', subtitle: 'Check the full task ID, filters, or page number.', valid: false }],
    };
  }
  const now = Math.floor(Date.now() / 1000);
  return {
    skipknowledge: true,
    cache: { seconds: 0 },
    items: page.items.map((task) => {
      const status = statusLabels[task.status] ?? task.status;
      const user = task.username || `#${task.user_id}`;
      const plugin = task.admin_info?.task_plugin?.name?.trim() || 'Unknown plugin';
      const model = task.properties?.origin_model_name?.trim()
        || task.properties?.upstream_model_name?.trim() || 'Unknown model';
      const duration = durationLabel(task, now);
      const detail = [
        `Task ID: ${task.task_id}`,
        `Status: ${status} (${task.status}) · ${task.progress || '—'}`,
        `Platform: ${task.platform || '—'} · Action: ${task.action || 'Not provided'}`,
        `Model: ${model}`,
        `Plugin: ${plugin}`,
        `User: ${user} (#${task.user_id}) · Channel: #${task.channel_id}`,
        `Submitted: ${dateLabel(task.submit_time)}`,
        `Started: ${dateLabel(task.start_time)}`,
        `Finished: ${dateLabel(task.finish_time)}`,
        `Duration: ${duration}`,
        ...(task.fail_reason ? [`Failure reason: ${task.fail_reason}`] : []),
      ].join('\n');
      return {
        uid: `task-${task.id}`,
        title: `${task.status === 'FAILURE' ? '🔴' : task.status === 'SUCCESS' ? '🟢' : '🟡'} ${duration} · ${model}`,
        subtitle: [
          dateLabel(task.submit_time), plugin, user,
          ...(task.fail_reason ? [`Failure reason: ${task.fail_reason.replace(/\s+/g, ' ')}`] : []),
        ].join(' · '),
        arg: ['task', 'artifacts', task.task_id, '--output-format', 'alfred'],
        mods: { cmd: { arg: task.task_id, subtitle: 'Copy task ID' } },
        text: { copy: task.task_id, largetype: detail },
      };
    }),
  };
}

export function errorFeedback(message: string, resource = 'task logs'): ScriptFilter {
  return {
    cache: { seconds: 0 },
    items: [{ title: `Unable to load ${resource}`, subtitle: message, valid: false }],
  };
}
