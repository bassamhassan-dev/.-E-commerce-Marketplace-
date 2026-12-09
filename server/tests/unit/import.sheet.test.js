import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';

import {
  MAX_BYTES,
  MAX_ROWS,
  poundsToPiasters,
  readSheet,
  toCount,
} from '../../src/modules/import/sheet.js';

const csv = (text, fileName = 'stock.csv') => readSheet({ fileName, buffer: Buffer.from(text, 'utf8') });

describe('poundsToPiasters', () => {
  it.each([
    ['7800', 780000],
    ['7,800', 780000],
    ['7,800 ج.م', 780000],
    ['EGP 7800.50', 780050],
    ['١٢٫٥', 1250],
    ['١٬٢٠٠٫٥٠', 120050],
    ['٧٨٠٠', 780000],
    ['0.005', 1],
  ])('reads %s as %s piasters', (input, expected) => {
    expect(poundsToPiasters(input)).toBe(expected);
  });

  it.each(['', null, undefined, 'free', '0', '-5', '.'])('refuses %s instead of guessing a price', (input) => {
    expect(poundsToPiasters(input)).toBeNull();
  });
});

describe('toCount', () => {
  it('reads Western and Arabic-Indic digits, and refuses a cell with none', () => {
    expect(toCount('12')).toBe(12);
    expect(toCount('١٢ قطعة')).toBe(12);
    expect(toCount('')).toBeNull();
    expect(toCount('كتير')).toBeNull();
    expect(toCount(null)).toBeNull();
  });
});

describe('readSheet: CSV', () => {
  it('maps English and Arabic headings, in any order, and numbers the rows as the seller sees them', async () => {
    const result = await csv('السعر,الاسم,Qty\n"1,200",شاحن,4\n300,كابل,9');

    expect(result.format).toBe('csv');
    expect(result.rows).toEqual([
      { rowNumber: 2, cells: { price: '1,200', name: 'شاحن', stock: '4' } },
      { rowNumber: 3, cells: { price: '300', name: 'كابل', stock: '9' } },
    ]);
  });

  it('treats alef, ta marbuta and ya spellings of a heading as the same heading', async () => {
    const result = await csv('اسم المنتج,الفئه\nشاحن,شواحن');

    expect(result.rows[0].cells).toEqual({ name: 'شاحن', category: 'شواحن' });
  });

  it('reads quoted cells with commas, doubled quotes and semicolon separators, and drops a BOM', async () => {
    const result = await csv('\uFEFFname;notes\n"a, b";"say ""hi"""\n');

    expect(result.rows[0].cells).toEqual({ name: 'a, b', notes: 'say "hi"' });
  });

  it('skips blank lines and rows with no name, and keeps the first of a repeated heading', async () => {
    const result = await csv('name,price,price\n\nshirt,10,99\n,5,5\n');

    expect(result.rows).toEqual([{ rowNumber: 2, cells: { name: 'shirt', price: '10' } }]);
  });

  it('caps the rows and says it truncated', async () => {
    const body = Array.from({ length: MAX_ROWS + 5 }, (_, i) => `item ${i}`).join('\n');

    const result = await csv('name\n' + body);

    expect(result.rows).toHaveLength(MAX_ROWS);
    expect(result.truncated).toBe(true);
  });

  it.each([
    ['an empty buffer', Buffer.alloc(0), 'EMPTY_FILE'],
    ['a file over the size limit', Buffer.alloc(MAX_BYTES + 1, 'a'), 'FILE_TOO_LARGE'],
  ])('refuses %s', async (_label, buffer, error) => {
    expect(await readSheet({ fileName: 'x.csv', buffer })).toEqual({ error });
  });

  it('refuses a header with no data rows, and rows with no name column', async () => {
    expect(await csv('name,price\n')).toEqual({ error: 'NO_ROWS' });
    expect(await csv('price,stock\n10,2')).toEqual({ error: 'NO_NAME_COLUMN' });
  });
});

describe('readSheet: Excel', () => {
  async function workbook(rows) {
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet('Sheet1');
    rows.forEach((row) => sheet.addRow(row));
    return Buffer.from(await book.xlsx.writeBuffer());
  }

  it('reads the first sheet by its headings, with numeric cells as text', async () => {
    const buffer = await workbook([
      ['الاسم', 'السعر', 'الكمية'],
      ['شاحن', 1200.5, 4],
      [null, null, null],
      ['كابل', 300, 9],
    ]);

    const result = await readSheet({ fileName: 'Stock.XLSX', buffer });

    expect(result.format).toBe('xlsx');
    expect(result.rows.map((row) => row.cells)).toEqual([
      { name: 'شاحن', price: '1200.5', stock: '4' },
      { name: 'كابل', price: '300', stock: '9' },
    ]);
  });

  it('says the file is unreadable when it is not a workbook', async () => {
    const result = await readSheet({ fileName: 'x.xlsx', buffer: Buffer.from('not a zip') });

    expect(result).toEqual({ error: 'UNREADABLE_FILE' });
  });
});
