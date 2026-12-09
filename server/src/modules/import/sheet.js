import ExcelJS from 'exceljs';

/**
 * A seller's own spreadsheet, read into rows we can work with.
 *
 * Two formats, one output. A seller exports Excel or CSV from whatever they
 * already keep their stock in, and the columns are in their words, not ours, so
 * every column is looked up through a list of names a person would actually
 * type. A column we cannot recognise is ignored rather than guessed at.
 */
export const MAX_ROWS = 200;
export const MAX_BYTES = 5 * 1024 * 1024;

/** The headings a seller might use, Arabic and English, for each thing we need. */
const COLUMNS = {
  name: ['name', 'product', 'product name', 'item', 'الاسم', 'اسم المنتج', 'المنتج', 'الصنف'],
  price: ['price', 'unit price', 'selling price', 'السعر', 'سعر', 'سعر البيع'],
  stock: ['stock', 'qty', 'quantity', 'available', 'الكمية', 'المخزون', 'العدد'],
  category: ['category', 'type', 'section', 'القسم', 'الفئة', 'التصنيف', 'النوع'],
  description: ['description', 'details', 'الوصف', 'وصف', 'التفاصيل'],
  image: ['image', 'photo', 'image url', 'picture', 'صورة', 'الصورة', 'رابط الصورة'],
  notes: ['notes', 'attributes', 'specs', 'specifications', 'ملاحظات', 'المواصفات', 'مواصفات'],
};

const normalise = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');

function columnFor(heading) {
  const key = normalise(heading);
  if (!key) return null;

  for (const [field, names] of Object.entries(COLUMNS)) {
    if (names.some((name) => normalise(name) === key)) return field;
  }

  return null;
}

/** The header row decides which cell is which; unknown headings keep their place but go nowhere. */
function mapHeader(cells) {
  const map = new Map();
  cells.forEach((cell, index) => {
    const field = columnFor(cell);
    if (field && !map.has(field)) map.set(field, index);
  });

  return map;
}

function toRecord(cells, map) {
  const record = {};
  for (const [field, index] of map.entries()) {
    const value = cells[index];
    record[field] = value === undefined || value === null ? '' : String(value).trim();
  }

  return record;
}

/** "7,800 ج.م" and "7800.50" are both pounds; the API counts piasters. */
export function poundsToPiasters(value) {
  const raw = String(value ?? '').trim();
  // A minus sign is not noise to strip: "-5" is not a price of 5.
  if (/^[-−–]/.test(raw)) return null;

  // ٫ is the Arabic decimal point and ٬ the Arabic thousands mark. Stripped as
  // noise, "١٢٫٥" read as 125 pounds instead of 12.5.
  const text = raw
    .replace(/٫/g, '.')
    .replace(/٬/g, ',')
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[^\d.,]/g, '')
    .replace(/,/g, '');
  if (!text) return null;

  const amount = Number(text);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  return Math.round(amount * 100);
}

export function toCount(value) {
  const text = String(value ?? '')
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[^\d]/g, '');
  if (!text) return null;

  const amount = Number(text);
  return Number.isFinite(amount) ? amount : null;
}

function splitCsvLine(line) {
  const cells = [];
  let cell = '';
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];

    if (quoted) {
      if (char === '"' && line[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ',' || char === ';') {
      cells.push(cell);
      cell = '';
    } else {
      cell += char;
    }
  }

  cells.push(cell);
  return cells;
}

function fromCsv(text) {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '');

  if (lines.length === 0) return [];

  const map = mapHeader(splitCsvLine(lines[0]));

  return lines.slice(1).map((line, index) => ({
    rowNumber: index + 2,
    cells: toRecord(splitCsvLine(line), map),
  }));
}

async function fromXlsx(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const sheet = workbook.worksheets[0];
  if (!sheet) return [];

  const rows = [];
  let map = null;

  sheet.eachRow((row, rowNumber) => {
    // exceljs counts from 1; the values array is the cells in column order.
    const cells = Array.isArray(row.values) ? row.values.slice(1) : [];

    if (!map) {
      map = mapHeader(cells);
      return;
    }

    const record = toRecord(cells, map);
    const filled = Object.values(record).some((value) => value !== '');
    if (filled) rows.push({ rowNumber, cells: record });
  });

  return rows;
}

/**
 * `{ rows: [{ rowNumber, cells }], format }`, or a refusal the seller can act on.
 */
export async function readSheet({ fileName, buffer }) {
  if (!buffer || buffer.length === 0) {
    return { error: 'EMPTY_FILE' };
  }
  if (buffer.length > MAX_BYTES) {
    return { error: 'FILE_TOO_LARGE' };
  }

  const lower = String(fileName ?? '').toLowerCase();
  const isExcel = lower.endsWith('.xlsx') || lower.endsWith('.xlsm');

  let rows;
  try {
    rows = isExcel ? await fromXlsx(buffer) : fromCsv(buffer.toString('utf8'));
  } catch {
    return { error: 'UNREADABLE_FILE' };
  }

  if (rows.length === 0) return { error: 'NO_ROWS' };

  const named = rows.filter((row) => row.cells.name);
  if (named.length === 0) return { error: 'NO_NAME_COLUMN' };

  return { rows: named.slice(0, MAX_ROWS), format: isExcel ? 'xlsx' : 'csv', truncated: rows.length > MAX_ROWS };
}
