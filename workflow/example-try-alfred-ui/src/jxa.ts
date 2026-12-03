import type { JSONValue } from 'alfred-ui-types';

// Only the native bridge surface used by this workflow. No Node.js at runtime.
interface NativeString {
  js: string | undefined;
  dataUsingEncoding(encoding: number): unknown;
}
interface NativeBridge {
  (text: string): NativeString;
  NSUTF8StringEncoding: number;
  NSProcessInfo: {
    processInfo: { environment: { objectForKey(name: string): NativeString } };
  };
  NSPasteboard: { generalPasteboard: { stringForType(type: unknown): NativeString } };
  NSPasteboardTypeString: unknown;
  NSJSONSerialization: {
    JSONObjectWithDataOptionsError(data: unknown, options: number, error: null): unknown;
  };
}
declare const $: NativeBridge;
declare const ObjC: {
  import(name: string): void;
  deepUnwrap(value: unknown): JSONValue | undefined;
};

export function envVar(name: string): string | undefined {
  return $.NSProcessInfo.processInfo.environment.objectForKey(name).js;
}

export function clipboardText(): string | undefined {
  ObjC.import('AppKit');
  return $.NSPasteboard.generalPasteboard.stringForType($.NSPasteboardTypeString).js;
}

// Preserve the original native parser's support for trailing commas.
export function parseJSON(text: string = ''): JSONValue | undefined {
  return ObjC.deepUnwrap($.NSJSONSerialization.JSONObjectWithDataOptionsError(
    $(text).dataUsingEncoding($.NSUTF8StringEncoding), 0, null,
  ));
}
