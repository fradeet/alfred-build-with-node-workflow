// Round decimal strings directly, without passing accounting amounts through
// binary floating point. Ties round away from zero, matching PostgreSQL NUMERIC.
export function formatDecimal(value: string, places = 2): string {
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value);
  if (!match) throw new Error('Invalid decimal amount.');
  const fraction = match[3] ?? '';
  const scale = 10n ** BigInt(places);
  let units = BigInt(match[2]!) * scale + BigInt(fraction.padEnd(places, '0').slice(0, places) || '0');
  if (Number(fraction[places] ?? '0') >= 5) units += 1n;
  const whole = (units / scale).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${match[1] && units !== 0n ? '-' : ''}${whole}.${(units % scale).toString().padStart(places, '0')}`;
}

export function formatCny(value: string): string { return `¥${formatDecimal(value)}`; }

// Exact addition for already aggregated PostgreSQL NUMERIC values.
export function sumDecimals(values: readonly string[]): string {
  const places = Math.max(0, ...values.map(value => (value.split('.')[1] ?? '').length));
  const scale = 10n ** BigInt(places);
  const units = values.reduce((sum, value) => {
    const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value);
    if (!match) throw new Error('Invalid decimal amount.');
    const amount = BigInt(match[2]!) * scale + BigInt((match[3] ?? '').padEnd(places, '0') || '0');
    return sum + (match[1] ? -amount : amount);
  }, 0n);
  const magnitude = units < 0n ? -units : units;
  return `${units < 0n ? '-' : ''}${magnitude / scale}${places ? `.${(magnitude % scale).toString().padStart(places, '0')}` : ''}`;
}

export function subtractDecimals(left: string, right: string): string {
  return sumDecimals([left, right.startsWith('-') ? right.slice(1) : `-${right}`]);
}
