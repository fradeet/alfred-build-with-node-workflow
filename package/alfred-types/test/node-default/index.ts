import type { AlfredEnvironment } from 'alfred-types';
import type { AlfredEnvironment as Environment } from 'alfred-types/environment';

const environment: AlfredEnvironment = {};
const sameEnvironment: Environment = environment;

// Ordinary type imports must leave ProcessEnv unchanged.
process.env.alfred_theme_subtext = 'custom';
// @ts-expect-error Subtext remains string | undefined until node-env is explicitly enabled.
const subtext: AlfredEnvironment['alfred_theme_subtext'] = process.env.alfred_theme_subtext;

void [sameEnvironment, subtext];
