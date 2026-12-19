import type { AlfredEnvironment } from './environment.js';

declare global {
  namespace NodeJS {
    interface ProcessEnv extends Omit<AlfredEnvironment, 'alfred_debug'> {
      /** Alfred 调试面板打开时为 '1'；保留 string 以兼容终端和测试中的其他值。 */
      alfred_debug?: string | undefined;
    }
  }
}
