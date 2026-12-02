import * as XLSX from 'xlsx';
import { ColumnMapping, SalesRecord } from '../types/sales';

export interface ParsedTableResult {
  headers: string[];
  rows: Record<string, unknown>[];
  sheetNames?: string[];
  activeSheet?: string;
}

const COLUMN_ALIASES: Record<keyof ColumnMapping, string[]> = {
  id: ['id', 'order_id', 'orderid', 'order id', 'invoice', 'transaction_id', 'txn_id', 'sku_order', 'ref'],
  date: ['date', 'order_date', 'order date', 'transaction_date', 'txn_date', 'created_at', 'sale_date', 'invoice_date', 'timestamp', 'period'],
  product: ['product', 'product_name', 'product name', 'item', 'item_name', 'sku', 'service', 'plan', 'description'],
  category: ['category', 'product_category', 'segment', 'line', 'department', 'group', 'type', 'vertical'],
  region: ['region', 'territory', 'country', 'market', 'location', 'area', 'geo', 'state', 'zone'],
  channel: ['channel', 'sales_channel', 'sales channel', 'source', 'platform', 'store', 'distribution', 'medium'],
  salesRep: ['sales_rep', 'sales rep', 'rep', 'owner', 'account_executive', 'ae', 'seller', 'agent', 'salesperson', 'manager'],
  customer: ['customer', 'client', 'account', 'customer_name', 'account_name', 'company', 'buyer', 'organization'],
  units: ['units', 'qty', 'quantity', 'volume', 'count', 'items_sold', 'units_sold', 'seats'],
  unitPrice: ['unit_price', 'unit price', 'price', 'rate', 'list_price', 'selling_price'],
  revenue: ['revenue', 'total_sales', 'sales', 'amount', 'total', 'total_revenue', 'gross_sales', 'net_sales', 'value', 'booking', 'mrr', 'arr'],
  cost: ['cost', 'cogs', 'total_cost', 'cost_of_goods', 'expense', 'expenses', 'unit_cost'],
  discount: ['discount', 'discount_pct', 'discount_%', 'disc', 'promo_discount'],
};

export function detectColumnMapping(headers: string[]): ColumnMapping {
  const normalizedHeaders = headers.map((h) => ({
    raw: h,
    norm: h.toLowerCase().trim().replace(/[\s\-]+/g, '_'),
  }));

  const findMatch = (aliases: string[]): string => {
    // Exact normalized match first
    for (const alias of aliases) {
      const aNorm = alias.replace(/[\s\-]+/g, '_');
      const exact = normalizedHeaders.find((h) => h.norm === aNorm);
      if (exact) return exact.raw;
    }
    // Partial contains match second
    for (const alias of aliases) {
      const aNorm = alias.replace(/[\s\-]+/g, '_');
      const partial = normalizedHeaders.find((h) => h.norm.includes(aNorm) || aNorm.includes(h.norm));
      if (partial) return partial.raw;
    }
    return '';
  };

  return {
    id: findMatch(COLUMN_ALIASES.id),
    date: findMatch(COLUMN_ALIASES.date),
    product: findMatch(COLUMN_ALIASES.product),
    category: findMatch(COLUMN_ALIASES.category),
    region: findMatch(COLUMN_ALIASES.region),
    channel: findMatch(COLUMN_ALIASES.channel),
    salesRep: findMatch(COLUMN_ALIASES.salesRep),
    customer: findMatch(COLUMN_ALIASES.customer),
    units: findMatch(COLUMN_ALIASES.units),
    unitPrice: findMatch(COLUMN_ALIASES.unitPrice),
    revenue: findMatch(COLUMN_ALIASES.revenue),
    cost: findMatch(COLUMN_ALIASES.cost),
    discount: findMatch(COLUMN_ALIASES.discount),
  };
}

function parseNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value === null || value === undefined) return NaN;
  const cleaned = String(value)
    .replace(/[$€£¥,\s%]/g, '')
    .trim();
  if (!cleaned) return NaN;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

function parseDateToIso(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;

  // Handle Excel serial dates (typically between 25000 and 60000 for 1968–2064)
  if (typeof value === 'number' && value > 20000 && value < 70000) {
    const utcDays = Math.floor(value - 25569);
    const utcMs = utcDays * 86400 * 1000;
    const d = new Date(utcMs);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString().slice(0, 10);
    }
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }

  const str = String(value).trim();
  // Match YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // Match MM/DD/YYYY or MM-DD-YYYY
  const usMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (usMatch) {
    let y = Number(usMatch[3]);
    if (y < 100) y += 2000;
    const m = Number(usMatch[1]);
    const d = Number(usMatch[2]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  const fallback = new Date(str);
  if (!Number.isNaN(fallback.getTime())) {
    return fallback.toISOString().slice(0, 10);
  }

  return null;
}

export async function parseExcelOrCsvFile(
  file: File,
  preferredSheet?: string
): Promise<ParsedTableResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheetNames = workbook.SheetNames;
  if (sheetNames.length === 0) {
    throw new Error('The uploaded workbook contains no sheets.');
  }
  const activeSheet = preferredSheet && sheetNames.includes(preferredSheet) ? preferredSheet : sheetNames[0];
  const sheet = workbook.Sheets[activeSheet];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (rows.length === 0) {
    throw new Error(`Sheet "${activeSheet}" is empty or has no readable rows.`);
  }
  const headers = Object.keys(rows[0]);
  return { headers, rows, sheetNames, activeSheet };
}

export function parseJsonText(text: string): ParsedTableResult {
  const parsed = JSON.parse(text);
  let rows: unknown[] = [];

  if (Array.isArray(parsed)) {
    rows = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const candidate =
      (parsed as Record<string, unknown>).data ??
      (parsed as Record<string, unknown>).records ??
      (parsed as Record<string, unknown>).rows ??
      (parsed as Record<string, unknown>).sales ??
      (parsed as Record<string, unknown>).items;
    if (Array.isArray(candidate)) {
      rows = candidate;
    }
  }

  const objectRows = rows.filter(
    (r): r is Record<string, unknown> => r !== null && typeof r === 'object' && !Array.isArray(r)
  );

  if (objectRows.length === 0) {
    throw new Error('JSON must be an array of objects or wrap rows in a "data", "records", or "rows" array.');
  }

  const headerSet = new Set<string>();
  objectRows.slice(0, 50).forEach((row) => Object.keys(row).forEach((k) => headerSet.add(k)));

  return {
    headers: Array.from(headerSet),
    rows: objectRows,
  };
}

// Parse SQL INSERT INTO statements into structured rows
function splitSqlValues(valStr: string): string[] {
  const values: string[] = [];
  let current = '';
  let inSingleQuote = false;
  let inDoubleQuote = false;

  for (let i = 0; i < valStr.length; i++) {
    const ch = valStr[i];
    if (ch === "'" && !inDoubleQuote) {
      if (inSingleQuote && valStr[i + 1] === "'") {
        current += "'";
        i++;
      } else {
        inSingleQuote = !inSingleQuote;
      }
    } else if (ch === '"' && !inSingleQuote) {
      inDoubleQuote = !inDoubleQuote;
    } else if (ch === ',' && !inSingleQuote && !inDoubleQuote) {
      values.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.length > 0 || valStr.endsWith(',')) {
    values.push(current.trim());
  }
  return values.map((v) => {
    if (v.toUpperCase() === 'NULL') return '';
    return v;
  });
}

export function parseSqlDump(sqlText: string): ParsedTableResult {
  const rows: Record<string, unknown>[] = [];
  let headers: string[] = [];

  // Match INSERT INTO table (col1, col2) VALUES (...); including multi-row tuples
  const insertRegex = /INSERT\s+INTO\s+[`"\[]?[\w.]+[`"\]]?\s*\(([^)]+)\)\s*VALUES\s*([\s\S]*?);/gi;
  let match: RegExpExecArray | null;

  while ((match = insertRegex.exec(sqlText)) !== null) {
    const cols = match[1]
      .split(',')
      .map((c) => c.trim().replace(/^[`"\[]|[`"\]]$/g, ''));
    if (headers.length === 0) headers = cols;

    const valuesBlock = match[2];
    // Extract each (...) tuple safely respecting quoted strings
    const tuples: string[] = [];
    let depth = 0;
    let inSingle = false;
    let start = -1;

    for (let i = 0; i < valuesBlock.length; i++) {
      const ch = valuesBlock[i];
      if (ch === "'") {
        if (inSingle && valuesBlock[i + 1] === "'") {
          i++;
        } else {
          inSingle = !inSingle;
        }
      } else if (!inSingle) {
        if (ch === '(') {
          if (depth === 0) start = i + 1;
          depth++;
        } else if (ch === ')') {
          depth--;
          if (depth === 0 && start !== -1) {
            tuples.push(valuesBlock.slice(start, i));
            start = -1;
          }
        }
      }
    }

    for (const tuple of tuples) {
      const vals = splitSqlValues(tuple);
      const rowObj: Record<string, unknown> = {};
      cols.forEach((col, idx) => {
        rowObj[col] = vals[idx] ?? '';
      });
      rows.push(rowObj);
    }
  }

  if (rows.length === 0) {
    throw new Error(
      'No valid SQL INSERT INTO (...) VALUES (...); statements were found in the file.'
    );
  }

  return { headers, rows };
}

export function normalizeMappedRows(
  rawRows: Record<string, unknown>[],
  mapping: ColumnMapping
): { records: SalesRecord[]; skippedCount: number; hasEstimatedCost: boolean } {
  const records: SalesRecord[] = [];
  let skippedCount = 0;
  let estimatedCostCount = 0;

  rawRows.forEach((row, index) => {
    const rawDate = mapping.date ? row[mapping.date] : null;
    const isoDate = parseDateToIso(rawDate);

    const rawUnits = mapping.units ? parseNumber(row[mapping.units]) : NaN;
    const rawUnitPrice = mapping.unitPrice ? parseNumber(row[mapping.unitPrice]) : NaN;
    const rawRevenue = mapping.revenue ? parseNumber(row[mapping.revenue]) : NaN;
    const rawCost = mapping.cost ? parseNumber(row[mapping.cost]) : NaN;
    const rawDiscount = mapping.discount ? parseNumber(row[mapping.discount]) : NaN;

    const units = Number.isFinite(rawUnits) && rawUnits > 0 ? rawUnits : 1;
    let revenue = rawRevenue;
    let unitPrice = rawUnitPrice;

    if (!Number.isFinite(revenue) && Number.isFinite(unitPrice)) {
      revenue = Math.round(units * unitPrice * 100) / 100;
    } else if (Number.isFinite(revenue) && !Number.isFinite(unitPrice)) {
      unitPrice = Math.round((revenue / units) * 100) / 100;
    }

    if (!isoDate || !Number.isFinite(revenue) || revenue < 0) {
      skippedCount++;
      return;
    }

    let cost = rawCost;
    if (!Number.isFinite(cost)) {
      // Standard fallback cost estimation (55% COGS) clearly flagged in metadata
      cost = Math.round(revenue * 0.55 * 100) / 100;
      estimatedCostCount++;
    }

    const profit = Math.round((revenue - cost) * 100) / 100;
    const discount = Number.isFinite(rawDiscount) ? Math.max(0, Math.min(100, rawDiscount)) : 0;

    const getText = (col: string, fallback: string) => {
      if (!col) return fallback;
      const v = row[col];
      const s = v === null || v === undefined ? '' : String(v).trim();
      return s || fallback;
    };

    records.push({
      id: getText(mapping.id, `IMP-${String(1001 + index)}`),
      date: isoDate,
      product: getText(mapping.product, 'Unspecified Product'),
      category: getText(mapping.category, 'General'),
      region: getText(mapping.region, 'Global'),
      channel: getText(mapping.channel, 'Direct'),
      salesRep: getText(mapping.salesRep, 'Unassigned'),
      customer: getText(mapping.customer, 'General Account'),
      units,
      unitPrice: Number.isFinite(unitPrice) ? unitPrice : revenue,
      revenue: Math.round(revenue * 100) / 100,
      cost: Math.round(cost * 100) / 100,
      profit,
      discount: Math.round(discount * 10) / 10,
    });
  });

  records.sort((a, b) => a.date.localeCompare(b.date));

  return {
    records,
    skippedCount,
    hasEstimatedCost: estimatedCostCount > 0 && estimatedCostCount === records.length,
  };
}

export function exportRecordsToCsv(records: SalesRecord[], filename: string) {
  const headers = [
    'Order ID',
    'Date',
    'Product',
    'Category',
    'Region',
    'Channel',
    'Sales Rep',
    'Customer',
    'Units',
    'Unit Price',
    'Revenue',
    'Cost',
    'Profit',
    'Discount %',
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.join(','),
    ...records.map((r) =>
      [
        r.id,
        r.date,
        r.product,
        r.category,
        r.region,
        r.channel,
        r.salesRep,
        r.customer,
        r.units,
        r.unitPrice.toFixed(2),
        r.revenue.toFixed(2),
        r.cost.toFixed(2),
        r.profit.toFixed(2),
        r.discount.toFixed(1),
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportRecordsToExcel(records: SalesRecord[], filename: string) {
  const sheetRows = records.map((r) => ({
    'Order ID': r.id,
    Date: r.date,
    Product: r.product,
    Category: r.category,
    Region: r.region,
    Channel: r.channel,
    'Sales Rep': r.salesRep,
    Customer: r.customer,
    Units: r.units,
    'Unit Price': r.unitPrice,
    Revenue: r.revenue,
    Cost: r.cost,
    Profit: r.profit,
    'Discount %': r.discount,
  }));

  const worksheet = XLSX.utils.json_to_sheet(sheetRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Sales Data');
  XLSX.writeFile(workbook, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function triggerTextDownload(content: string, filename: string, mime = 'text/plain;charset=utf-8;') {
  const blob = new Blob([content], { type: mime });
  triggerDownload(blob, filename);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
