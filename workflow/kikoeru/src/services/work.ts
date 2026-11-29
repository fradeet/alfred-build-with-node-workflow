export function dlsiteId(input: string): string {
  const value = input.trim();
  let match = /^(?:RJ)?([0-9]+)$/i.exec(value);
  if (!match) {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new Error('Expected a numeric work ID, RJ number or Kikoeru work URL');
    }
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Expected an HTTP(S) work URL');
    match = /\/work\/(?:RJ)?([0-9]+)\/?$/i.exec(url.pathname);
  }
  if (!match?.[1]) throw new Error('No work ID found');
  const digits = match[1].replace(/^0+/, '');
  if (!digits || digits.length > 8) throw new Error('Work ID must contain 1 to 8 digits');
  return digits.length > 6 ? digits.padStart(8, '0') : digits.padStart(6, '0');
}
