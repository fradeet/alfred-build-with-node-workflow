import type {} from 'alfred-types/node-env';
import type { AlfredEnvironment } from 'alfred-types';

const cache: string | undefined = process.env.alfred_workflow_cache;
const subtext: AlfredEnvironment['alfred_theme_subtext'] = process.env.alfred_theme_subtext;
const custom: string | undefined = process.env.API_TOKEN;

const environment: NodeJS.ProcessEnv = {
  alfred_workflow_cache: '/tmp/example/cache',
  alfred_debug: '0',
  alfred_theme_subtext: '3',
  API_TOKEN: 'example',
};
environment.alfred_workflow_cache = undefined;
environment.alfred_theme_subtext = undefined;
environment.alfred_debug = undefined;

// @ts-expect-error The opt-in adapter provides the documented subtext modes.
const invalidSubtext: NodeJS.ProcessEnv = { alfred_theme_subtext: '4' };
// @ts-expect-error Node environment values must remain strings.
const numericWidth: NodeJS.ProcessEnv = { alfred_theme_window_width: 700 };

void [cache, subtext, custom, environment, invalidSubtext, numericWidth];
