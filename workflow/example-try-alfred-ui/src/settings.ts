export const constraints = ['auto', 'fit', 'centre'] as const;
export type RenderConstraint = typeof constraints[number];

export function renderConstraint(value: string | undefined): RenderConstraint {
  const match = constraints.find(constraint => constraint === value);
  if (!match) throw new Error(`Unknown render constraint: ${value}`);
  return match;
}
