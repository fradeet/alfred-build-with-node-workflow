import type { AlfredEnvironment } from 'alfred-types';
import type { AlfredEnvironment as Environment } from 'alfred-types/environment';

const empty: AlfredEnvironment = {};
const environment: Environment = {
  alfred_workflow_bundleid: 'com.example.workflow',
  alfred_workflow_name: 'Example',
  alfred_workflow_description: 'Example workflow',
  alfred_workflow_version: '1.0.0',
  alfred_workflow_uid: 'user.workflow.example',
  alfred_workflow_data: '/tmp/example/data',
  alfred_workflow_cache: '/tmp/example/cache',
  alfred_version: '5.5.1',
  alfred_version_build: '2273',
  alfred_preferences: '/tmp/Alfred.alfredpreferences',
  alfred_preferences_localhash: 'example',
  alfred_theme: 'theme.bundled.moderndark',
  alfred_theme_window_width: '700',
  alfred_theme_background: 'rgba(0,0,0,0.40)',
  alfred_theme_selection_background: 'rgba(53,129,136,1.00)',
  alfred_theme_subtext: '0',
  alfred_debug: '1',
  alfred_workflow_keyword: 'example',
};

environment.alfred_workflow_cache = undefined;
environment.alfred_debug = undefined;
environment.alfred_theme_subtext = undefined;

const subtextModes: NonNullable<AlfredEnvironment['alfred_theme_subtext']>[] = ['0', '1', '2', '3'];

// @ts-expect-error Environment variables remain strings.
const numericBuild: AlfredEnvironment = { alfred_version_build: 2273 };
// @ts-expect-error Alfred only sets '1' when the debug panel is open.
const invalidDebug: AlfredEnvironment = { alfred_debug: '0' };
// @ts-expect-error Only the documented subtext modes are accepted.
const invalidSubtext: AlfredEnvironment = { alfred_theme_subtext: '4' };
// @ts-expect-error Custom workflow variables belong in the consuming workflow's types.
const customVariable: AlfredEnvironment = { API_TOKEN: 'example' };

void [empty, environment, subtextModes, numericBuild, invalidDebug, invalidSubtext, customVariable];
