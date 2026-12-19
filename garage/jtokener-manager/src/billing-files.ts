import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { read, utils } from 'xlsx';
import type { Channel } from './billing.ts';
import { csvHeaders, parseBillingRecords, readBillingCsv, validateBillingHeaders, type ParsedBillingCsv } from './csv.ts';
import { InputError } from './dates.ts';

export function parseBanaWorkbook(buffer: Buffer): ParsedBillingCsv {
  let records: unknown[][];
  let sheet;
  try {
    if (!buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) throw new Error();
    const workbook = read(buffer, { type: 'buffer', cellDates: false, cellText: false, cellFormula: true, nodim: true });
    sheet = workbook.Sheets['余额明细'];
    if (!sheet) throw new InputError('Bana Excel must contain the 余额明细 worksheet.');
    records = utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '', blankrows: false });
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw new InputError('Unable to parse Bana Excel. Select a valid .xlsx balance-log export.');
  }
  const headers = records.shift();
  if (!headers || !headers.every(value => typeof value === 'string')) throw new InputError('Invalid Bana Excel headers.');
  const names = validateBillingHeaders('bana', headers as string[], 'Excel');
  const required: readonly string[] = csvHeaders.bana;
  const columns = names.map((name, col) => ({ name, col })).filter(({ name }) => required.includes(name));
  const used = new Set(columns.map(({ col }) => col));
  // Extra columns are not imported or validated; required fields must still
  // contain exported values rather than cached formulas or spreadsheet errors.
  for (const [address, cell] of Object.entries(sheet!)) {
    if (address.startsWith('!') || !used.has(utils.decode_cell(address).c)) continue;
    if (cell && typeof cell === 'object' && ('f' in cell || cell.t === 'e')) {
      throw new InputError('Bana Excel must contain exported values, without formulas or error cells.');
    }
  }
  const rows = records.map((cells, index) => {
    if (cells.length !== names.length) throw new InputError(`Excel record ${index + 1}: unexpected column count.`);
    return Object.fromEntries(columns.map(({ name, col }) => {
      let value = cells[col];
      if (name === '变动金额' && typeof value === 'number' && Number.isFinite(value)) {
        // Exported numeric cells are converted to decimal text once, then all
        // validation/accounting is exact decimal arithmetic. Reject >6 places.
        const fixed = value.toFixed(6);
        if (Number(fixed) !== value) throw new InputError(`Excel record ${index + 1}: amount exceeds six decimal places.`);
        value = fixed;
      }
      return [name, value];
    }));
  });
  return parseBillingRecords('bana', rows, 'Excel');
}

export async function readBillingFile(channel: Channel, file: string): Promise<ParsedBillingCsv> {
  if (extname(file).toLowerCase() !== '.xlsx') return readBillingCsv(channel, file);
  if (channel !== 'bana') throw new InputError('Excel import is supported only for Bana. Select the matching CSV for other sources.');
  let buffer: Buffer;
  try { buffer = await readFile(file); }
  catch { throw new InputError('Unable to read Bana Excel. Select a readable .xlsx file.'); }
  return parseBanaWorkbook(buffer);
}
