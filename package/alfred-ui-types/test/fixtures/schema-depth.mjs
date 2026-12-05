export const depths = [5, 10, 15, 20, 30, 50];

const layouts = {
  stack: () => 'stack',
  border: () => 'border',
  mixed: level => level % 2 === 0 ? 'stack' : 'border',
};
const region = "constraints: { region: 'centre' }, ";
const label = `{ type: 'label', ${region}}`;

function viewTree(start, end, layout, child = label, { omitLastConstraints = false, dynamic = false } = {}) {
  for (let level = end - 1; level >= start; level--) {
    const constraints = omitLastConstraints && level === end - 1 ? '' : region;
    const kind = dynamic && level % 2 === 1 ? "type: '{var:kind}', " : '';
    child = `{ ${kind}layout: '${layout(level)}', ${constraints}components: [${child}] }`;
  }
  return child;
}

export function depthFixture(depth, { entry = 'alfred-ui-types/schema', inline = false, dynamic = false } = {}) {
  const lines = [`import type { SchemaAlfredUI, ViewFor, ChildConstraints } from '${entry}';`];
  for (const [name, layout] of Object.entries(layouts)) {
    let child = label;
    let topDepth = depth;
    // Explicitly typed, checked subtrees contain the compiler's structural comparison.
    if (depth === 50 && !inline) {
      for (let start = depth - 10; start >= 10; start -= 10) {
        const subtree = name + start;
        const shape = `ViewFor<'${layout(start)}'> & { constraints: ChildConstraints<'border'> }`;
        lines.push(`const ${subtree}: ${shape} = ${viewTree(start, start + 10, layout, child, { dynamic })} as const;`);
        child = subtree;
      }
      topDepth = 10;
    }
    lines.push(`export const ${name} = { window: { root: ${viewTree(0, topDepth, layout, child, { dynamic })} } } as const satisfies SchemaAlfredUI;`);
  }
  return lines.join('\n') + '\n';
}

export function invalidDepthFixture({ expectedErrors = true } = {}) {
  // Depth starts at zero. These are the last edges still checked by SchemaComponent.
  const flex = viewTree(0, 16, level => level === 15 ? 'flex' : 'stack', label);
  const border = viewTree(0, 17, layouts.border, label, { omitLastConstraints: true });
  const directive = reason => expectedErrors ? `// @ts-expect-error ${reason}\n` : '';
  return [
    "import type { SchemaAlfredUI, SchemaComponent } from 'alfred-ui-types/schema';\n",
    directive('A child at depth 16 under a border view needs region.'),
    `export const missingRegion = { window: { root: ${border} } } as const satisfies SchemaAlfredUI;\n`,
    directive('A child at depth 16 under a flex view needs grid.'),
    `export const missingGrid = ${flex} as const satisfies SchemaComponent;\n`,
  ].join('');
}
