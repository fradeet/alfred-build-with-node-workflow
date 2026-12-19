import assert from 'node:assert/strict';

// Resolve inline templates before inspecting the native component tree in tests.
// Leave runtime {value:…} and {var:…} placeholders untouched.
export function expandTemplates(value: any, templates: Readonly<Record<string, unknown>>): any {
  function substitute(value: any, params: Record<string, any>): any {
    if (typeof value === 'string') {
      const exact = /^\{param:([^}]+)\}$/.exec(value);
      if (exact) {
        assert.ok(Object.hasOwn(params, exact[1]!), `Missing template parameter: ${exact[1]}`);
        return structuredClone(params[exact[1]!]);
      }
      return value.replace(/\{param:([^}]+)\}/g, (_, name) => {
        assert.ok(Object.hasOwn(params, name), `Missing template parameter: ${name}`);
        return typeof params[name] === 'string' ? params[name] : JSON.stringify(params[name]);
      });
    }
    if (Array.isArray(value)) return value.map(item => substitute(item, params));
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, substitute(item, params)]));
  }

  if (Array.isArray(value)) return value.map(item => expandTemplates(item, templates));
  if (!value || typeof value !== 'object') return value;
  if (value.type === 'template') {
    assert.ok(Object.hasOwn(templates, value.src), `Unknown template: ${value.src}`);
    const component = substitute(templates[value.src], value.params ?? {});
    for (const key of ['id', 'constraints']) {
      if (Object.hasOwn(value, key)) component[key] = value[key];
    }
    return expandTemplates(component, templates);
  }
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, expandTemplates(item, templates)]));
}
