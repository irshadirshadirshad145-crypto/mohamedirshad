import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Download } from 'lucide-react';
import { SalesRecord } from '../types/sales';
import { formatCurrencyExact, formatNumber, formatPercent } from '../utils/analytics';
import { exportRecordsToCsv, exportRecordsToExcel } from '../utils/dataParser';

interface DataLedgerViewProps {
  records: SalesRecord[];
  datasetName: string;
}

type SortKey =
  | 'date'
  | 'id'
  | 'product'
  | 'category'
  | 'region'
  | 'channel'
  | 'units'
  | 'revenue'
  | 'profit'
  | 'margin';

export function DataLedgerView({ records, datasetName }: DataLedgerViewProps) {
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'date' || key === 'revenue' || key === 'profit' ? 'desc' : 'asc');
    }
    setPage(1);
  };

  const sorted = useMemo(() => {
    const copy = [...records];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'margin') {
        const ma = a.revenue > 0 ? a.profit / a.revenue : 0;
        const mb = b.revenue > 0 ? b.profit / b.revenue : 0;
        cmp = ma - mb;
      } else if (sortKey === 'units' || sortKey === 'revenue' || sortKey === 'profit') {
        cmp = a[sortKey] - b[sortKey];
      } else {
        cmp = String(a[sortKey]).localeCompare(String(b[sortKey]));
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [records, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const safeFileSlug = datasetName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

  const columns: { key: SortKey; label: string; align: 'left' | 'right' }[] = [
    { key: 'date', label: 'Date', align: 'left' },
    { key: 'id', label: 'Order ID', align: 'left' },
    { key: 'product', label: 'Product', align: 'left' },
    { key: 'category', label: 'Category', align: 'left' },
    { key: 'region', label: 'Region', align: 'left' },
    { key: 'channel', label: 'Channel', align: 'left' },
    { key: 'units', label: 'Units', align: 'right' },
    { key: 'revenue', label: 'Revenue', align: 'right' },
    { key: 'profit', label: 'Profit', align: 'right' },
    { key: 'margin', label: 'Margin', align: 'right' },
  ];

  return (
    <section className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Transaction Ledger
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            Showing {formatNumber(sorted.length)} filtered records · Click column headers to sort
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportRecordsToCsv(sorted, `${safeFileSlug || 'sales'}_filtered.csv`)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => exportRecordsToExcel(sorted, `${safeFileSlug || 'sales'}_filtered.xlsx`)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-2.5 font-medium whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSort(col.key)}
                    className={`inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 ${
                      sortKey === col.key ? 'font-semibold text-blue-700 dark:text-blue-400' : ''
                    }`}
                  >
                    <span>{col.label}</span>
                    {sortKey === col.key &&
                      (sortDir === 'asc' ? (
                        <ArrowUp className="h-3 w-3" />
                      ) : (
                        <ArrowDown className="h-3 w-3" />
                      ))}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {pageRows.map((r) => {
              const marginPct = r.revenue > 0 ? (r.profit / r.revenue) * 100 : 0;
              return (
                <tr
                  key={`${r.id}-${r.date}-${r.product}`}
                  className="h-10 transition-colors hover:bg-slate-50/90 dark:hover:bg-slate-800/40"
                >
                  <td className="px-4 py-2 font-mono text-slate-600 tabular-nums whitespace-nowrap dark:text-slate-400">
                    {r.date}
                  </td>
                  <td className="px-4 py-2 font-mono text-slate-700 whitespace-nowrap dark:text-slate-300">
                    {r.id}
                  </td>
                  <td className="max-w-[220px] truncate px-4 py-2 font-medium text-slate-900 dark:text-slate-100">
                    {r.product}
                  </td>
                  <td className="px-4 py-2 text-slate-600 whitespace-nowrap dark:text-slate-400">
                    {r.category}
                  </td>
                  <td className="px-4 py-2 text-slate-600 whitespace-nowrap dark:text-slate-400">
                    {r.region}
                  </td>
                  <td className="px-4 py-2 text-slate-600 whitespace-nowrap dark:text-slate-400">
                    {r.channel}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-slate-700 tabular-nums dark:text-slate-300">
                    {formatNumber(r.units)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                    {formatCurrencyExact(r.revenue)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-slate-700 tabular-nums dark:text-slate-300">
                    {formatCurrencyExact(r.profit)}
                  </td>
                  <td
                    className={`px-4 py-2 text-right font-mono tabular-nums ${
                      marginPct >= 45
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : marginPct < 25
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {formatPercent(marginPct)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <span>Rows per page</span>
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono tabular-nums">
            Page {safePage} of {totalPages}
          </span>
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
