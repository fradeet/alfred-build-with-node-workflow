import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { JSONActions } from 'alfred-ui-types/schema';
import { importFailed, mappingFailed, reportFailed } from './feedback.ts';

const execute = promisify(execFile);

// The business CLI keeps conventional nonzero failure exits. Alfred receives
// its JSON through a UI adapter that completes successfully even for handled
// failures, so controls are restored instead of remaining in the busy state.
export async function runUICommand(script: string, args: string[], timeout = 45000): Promise<JSONActions> {
  let stdout = '';
  let timedOut = false;
  try {
    ({ stdout } = await execute(process.execPath, [script, ...args], {
      encoding: 'utf8', timeout, maxBuffer: 1024 * 1024,
    }));
  } catch (error) {
    const failure = error as { stdout?: string; killed?: boolean };
    stdout = failure.stdout ?? '';
    timedOut = failure.killed === true;
  }
  if (!timedOut) {
    try {
      const response = JSON.parse(stdout);
      if (response && typeof response.update?.ids === 'object' && response.update.ids !== null) return response;
    } catch { /* A crashed CLI may return no JSON at all. */ }
  }
  const isImport = args.some((arg, index) => arg === 'billing' && ['import', 'inspect-csv'].includes(args[index + 1] ?? ''));
  const isMapping = args.some((arg, index) => arg === 'billing' && args[index + 1] === 'mapping');
  const message = timedOut
    ? 'The operation timed out. Check database access and try again.'
    : 'The operation could not finish. Check the workflow runtime and try again.';
  return isMapping ? mappingFailed(message) : isImport ? importFailed(message) : reportFailed(message);
}
