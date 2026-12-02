import React, { useMemo, useRef, useState } from 'react';
import { Database, Download, FileSpreadsheet, Globe, Upload, X } from 'lucide-react';
import { buildSampleSqlDump, SAMPLE_DATASETS } from '../data/sampleDatasets';
import { ColumnMapping, DatasetMeta, DatasetSource, SalesRecord } from '../types/sales';
import {
  detectColumnMapping,
  exportRecordsToCsv,
  exportRecordsToExcel,
  normalizeMappedRows,
  ParsedTableResult,
  parseExcelOrCsvFile,
  parseJsonText,
  parseSqlDump,
  triggerTextDownload,
} from '../utils/dataParser';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: (records: SalesRecord[], meta: DatasetMeta) => void;
}

type ImportTab = 'file' | 'database' | 'api';

const MAPPING_FIELDS: { key: keyof ColumnMapping; label: string; required?: boolean }[] = [
  { key: 'date', label: 'Transaction Date', required: true },
  { key: 'revenue', label: 'Revenue / Sales Amount', required: true },
  { key: 'product', label: 'Product / Item Name' },
  { key: 'category', label: 'Category' },
  { key: 'region', label: 'Region / Market' },
  { key: 'channel', label: 'Sales Channel' },
  { key: 'units', label: 'Units / Quantity' },
  { key: 'unitPrice', label: 'Unit Price' },
  { key: 'cost', label: 'Cost / COGS' },
  { key: 'discount', label: 'Discount %' },
  { key: 'salesRep', label: 'Sales Rep' },
  { key: 'customer', label: 'Customer / Account' },
  { key: 'id', label: 'Order ID' },
];

export function ImportModal({ isOpen, onClose, onImportComplete }: ImportModalProps) {
  const [activeTab, setActiveTab] = useState<ImportTab>('file');
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Parsed staging state for Column Mapping step
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [stagedName, setStagedName] = useState<string>('');
  const [stagedSource, setStagedSource] = useState<DatasetSource>('CSV');
  const [parsed, setParsed] = useState<ParsedTableResult | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);

  // SQL & API inputs
  const [sqlText, setSqlText] = useState('');
  const [apiUrl, setApiUrl] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const previewNormalization = useMemo(() => {
    if (!parsed || !mapping) return null;
    return normalizeMappedRows(parsed.rows, mapping);
  }, [parsed, mapping]);

  if (!isOpen) return null;

  const resetStaging = () => {
    setStagedFile(null);
    setParsed(null);
    setMapping(null);
    setError(null);
  };

  const stageResult = (result: ParsedTableResult, name: string, source: DatasetSource, file?: File) => {
    setStagedFile(file ?? null);
    setStagedName(name);
    setStagedSource(source);
    setParsed(result);
    setMapping(detectColumnMapping(result.headers));
    setError(null);
  };

  const handleFileSelected = async (file: File) => {
    setError(null);
    setLoading(true);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        const res = await parseExcelOrCsvFile(file);
        stageResult(res, file.name.replace(/\.(xlsx|xls)$/i, ''), 'Excel', file);
      } else if (lower.endsWith('.csv') || lower.endsWith('.tsv')) {
        const res = await parseExcelOrCsvFile(file);
        stageResult(res, file.name.replace(/\.(csv|tsv)$/i, ''), 'CSV', file);
      } else if (lower.endsWith('.json')) {
        const text = await file.text();
        const res = parseJsonText(text);
        stageResult(res, file.name.replace(/\.json$/i, ''), 'JSON');
      } else if (lower.endsWith('.sql')) {
        const text = await file.text();
        const res = parseSqlDump(text);
        stageResult(res, file.name.replace(/\.sql$/i, ''), 'SQL Dump');
      } else {
        throw new Error('Unsupported file format. Please upload .xlsx, .xls, .csv, .json, or .sql.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse file.');
    } finally {
      setLoading(false);
    }
  };

  const handleSheetSwitch = async (sheetName: string) => {
    if (!stagedFile) return;
    setLoading(true);
    try {
      const res = await parseExcelOrCsvFile(stagedFile, sheetName);
      stageResult(res, `${stagedFile.name.replace(/\.(xlsx|xls)$/i, '')} (${sheetName})`, 'Excel', stagedFile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read worksheet.');
    } finally {
      setLoading(false);
    }
  };

  const handleParseSqlInput = () => {
    setError(null);
    if (!sqlText.trim()) {
      setError('Paste SQL INSERT statements or load the sample SQL dump first.');
      return;
    }
    try {
      const res = parseSqlDump(sqlText);
      stageResult(res, 'SQL Query Import', 'SQL Dump');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not parse SQL dump.');
    }
  };

  const handleFetchEndpoint = async () => {
    setError(null);
    const trimmed = apiUrl.trim();
    if (!trimmed) {
      setError('Enter a valid HTTPS JSON endpoint URL.');
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(trimmed);
      if (!response.ok) {
        throw new Error(`Endpoint returned HTTP ${response.status} ${response.statusText}.`);
      }
      const text = await response.text();
      const res = parseJsonText(text);
      const hostname = new URL(trimmed).hostname;
      stageResult(res, `API Import (${hostname})`, 'Database API');
    } catch (err) {
      setError(
        err instanceof Error
          ? `Request failed: ${err.message} (Ensure the endpoint returns JSON and allows CORS.)`
          : 'Failed to fetch data from endpoint.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmImport = () => {
    if (!previewNormalization || previewNormalization.records.length === 0) {
      setError('No valid rows could be parsed. Verify Date and Revenue column mappings.');
      return;
    }
    const meta: DatasetMeta = {
      id: `custom-${Date.now()}`,
      name: stagedName || 'Imported Sales Dataset',
      source: stagedSource,
      importedAt: new Date().toISOString().slice(0, 10),
      rowCount: previewNormalization.records.length,
      hasEstimatedCost: previewNormalization.hasEstimatedCost,
    };
    onImportComplete(previewNormalization.records, meta);
    resetStaging();
    onClose();
  };

  const handleLoadBuiltInTable = (bundleId: string) => {
    const bundle = SAMPLE_DATASETS.find((b) => b.meta.id === bundleId);
    if (!bundle) return;
    onImportComplete(bundle.records, {
      ...bundle.meta,
      importedAt: new Date().toISOString().slice(0, 10),
    });
    resetStaging();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2
              id="import-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {parsed ? 'Map Columns & Preview Import' : 'Import Sales Data'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {parsed
                ? `${stagedName} · ${parsed.rows.length.toLocaleString()} raw rows detected`
                : 'Load transactions from Excel, CSV, SQL dumps, JSON, or database tables'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              resetStaging();
              onClose();
            }}
            aria-label="Close import modal"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {error && (
            <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          {!parsed ? (
            <>
              {/* Source Switcher Tabs */}
              <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
                {(
                  [
                    { id: 'file', label: 'Excel & CSV Files', icon: FileSpreadsheet },
                    { id: 'database', label: 'Database Tables & SQL', icon: Database },
                    { id: 'api', label: 'REST / JSON Endpoint', icon: Globe },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(tab.id);
                        setError(null);
                      }}
                      className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                          : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Tab 1: File Dropzone */}
              {activeTab === 'file' && (
                <div className="mt-5 space-y-5">
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) handleFileSelected(file);
                    }}
                    className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-10 text-center transition-colors ${
                      isDragging
                        ? 'border-blue-600 bg-blue-50/50 dark:border-blue-400 dark:bg-blue-950/30'
                        : 'border-slate-300 bg-slate-50/60 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-950/40'
                    }`}
                  >
                    <Upload className="h-7 w-7 text-slate-400" />
                    <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                      Drop your Excel, CSV, JSON, or SQL file here
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Supports .xlsx, .xls, .csv, .tsv, .json, and .sql dumps · Processed locally in your browser
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv,.tsv,.json,.sql"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleFileSelected(file);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => fileInputRef.current?.click()}
                      className="mt-4 inline-flex h-9 items-center rounded-md bg-blue-700 px-4 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50"
                    >
                      {loading ? 'Reading file...' : 'Browse Files'}
                    </button>
                  </div>

                  {/* Downloadable Test Templates */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-950">
                    <span className="text-slate-600 dark:text-slate-400">
                      Need a template to test importing?
                    </span>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          exportRecordsToCsv(
                            SAMPLE_DATASETS[0].records.slice(0, 60),
                            'revledger_template.csv'
                          )
                        }
                        className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline dark:text-blue-400"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Sample CSV
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          exportRecordsToExcel(
                            SAMPLE_DATASETS[1].records.slice(0, 60),
                            'revledger_template.xlsx'
                          )
                        }
                        className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline dark:text-blue-400"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Sample Excel (.xlsx)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          triggerTextDownload(
                            buildSampleSqlDump(SAMPLE_DATASETS[2].records, 'saas_sales'),
                            'revledger_dump.sql'
                          )
                        }
                        className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline dark:text-blue-400"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Sample SQL
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Database Tables & SQL Paste */}
              {activeTab === 'database' && (
                <div className="mt-5 space-y-6">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Sample Relational Sales Tables
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Load a pre-populated relational schema directly into the analytics engine.
                    </p>
                    <div className="mt-3 divide-y divide-slate-200 rounded-md border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                      {SAMPLE_DATASETS.map((bundle) => (
                        <div
                          key={bundle.meta.id}
                          className="flex flex-col justify-between gap-3 px-4 py-3 sm:flex-row sm:items-center"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                {bundle.meta.name}
                              </span>
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-mono">{bundle.tableName}</span> ·{' '}
                              <span className="font-mono tabular-nums">
                                {bundle.records.length} rows
                              </span>{' '}
                              · {bundle.description}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleLoadBuiltInTable(bundle.meta.id)}
                            className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                          >
                            Load Table
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          Paste SQL Dump (INSERT Statements)
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          Paste PostgreSQL, MySQL, or SQLite INSERT statements to extract records.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSqlText(
                            buildSampleSqlDump(SAMPLE_DATASETS[2].records, 'saas_subscriptions')
                          )
                        }
                        className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                      >
                        Fill Sample SQL
                      </button>
                    </div>
                    <textarea
                      rows={5}
                      value={sqlText}
                      onChange={(e) => setSqlText(e.target.value)}
                      placeholder="INSERT INTO sales (order_date, product, category, region, units, revenue, cost) VALUES ('2026-03-14', 'Enterprise Plan', 'Software', 'North America', 3, 12400, 2600);"
                      className="mt-2 w-full rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                    />
                    <div className="mt-2.5 flex justify-end">
                      <button
                        type="button"
                        onClick={handleParseSqlInput}
                        className="inline-flex h-9 items-center rounded-md bg-blue-700 px-4 text-xs font-medium text-white hover:bg-blue-800"
                      >
                        Parse SQL &amp; Map Columns
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 3: REST / JSON Endpoint */}
              {activeTab === 'api' && (
                <div className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="api-endpoint-input"
                      className="block text-xs font-semibold text-slate-900 dark:text-slate-100"
                    >
                      Database API / JSON Endpoint URL
                    </label>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Fetch a JSON array of sales records (or an object containing a <code className="font-mono">data</code> / <code className="font-mono">rows</code> array) from any CORS-enabled endpoint.
                    </p>
                    <div className="mt-3 flex gap-2">
                      <input
                        id="api-endpoint-input"
                        type="url"
                        value={apiUrl}
                        onChange={(e) => setApiUrl(e.target.value)}
                        placeholder="https://api.example.com/v1/sales-export.json"
                        className="h-9 flex-1 rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleFetchEndpoint}
                        className="inline-flex h-9 items-center rounded-md bg-blue-700 px-4 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        {loading ? 'Fetching...' : 'Fetch & Map'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Step 2: Interactive Column Mapping & Preview */
            <div className="space-y-5">
              {/* Dataset name + optional Excel sheet selector */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Dataset Title
                  </label>
                  <input
                    type="text"
                    value={stagedName}
                    onChange={(e) => setStagedName(e.target.value)}
                    className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                {parsed.sheetNames && parsed.sheetNames.length > 1 && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Excel Worksheet
                    </label>
                    <select
                      value={parsed.activeSheet}
                      onChange={(e) => handleSheetSwitch(e.target.value)}
                      className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      {parsed.sheetNames.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Column Mapping Grid */}
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Column Mapping
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Auto-detected from headers. Verify Date and Revenue (or Unit Price) to compute all KPIs.
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {MAPPING_FIELDS.map((field) => (
                    <div key={field.key}>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        {field.label}
                        {field.required && <span className="text-red-600"> *</span>}
                      </label>
                      <select
                        value={mapping?.[field.key] ?? ''}
                        onChange={(e) =>
                          setMapping((prev) =>
                            prev ? { ...prev, [field.key]: e.target.value } : prev
                          )
                        }
                        className="mt-1 h-8 w-full rounded border border-slate-200 bg-white px-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                      >
                        <option value="">— Not mapped —</option>
                        {parsed.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Validation & Sample Preview */}
              {previewNormalization && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      Parsed Preview (first 5 rows)
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {previewNormalization.records.length.toLocaleString()} valid rows
                      {previewNormalization.skippedCount > 0 &&
                        ` · ${previewNormalization.skippedCount} skipped`}
                      {previewNormalization.hasEstimatedCost &&
                        ' · Cost estimated at 55% COGS (no cost column mapped)'}
                    </span>
                  </div>

                  <div className="overflow-x-auto rounded-md border border-slate-200 dark:border-slate-800">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                          <th className="px-3 py-2 text-left font-medium">Date</th>
                          <th className="px-3 py-2 text-left font-medium">Product</th>
                          <th className="px-3 py-2 text-left font-medium">Category</th>
                          <th className="px-3 py-2 text-left font-medium">Region</th>
                          <th className="px-3 py-2 text-right font-medium">Units</th>
                          <th className="px-3 py-2 text-right font-medium">Revenue</th>
                          <th className="px-3 py-2 text-right font-medium">Profit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {previewNormalization.records.slice(0, 5).map((r) => (
                          <tr key={r.id}>
                            <td className="px-3 py-1.5 font-mono tabular-nums">{r.date}</td>
                            <td className="max-w-[160px] truncate px-3 py-1.5">{r.product}</td>
                            <td className="px-3 py-1.5">{r.category}</td>
                            <td className="px-3 py-1.5">{r.region}</td>
                            <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                              {r.units}
                            </td>
                            <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                              ${r.revenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </td>
                            <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                              ${r.profit.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-950">
          {parsed ? (
            <>
              <button
                type="button"
                onClick={resetStaging}
                className="h-9 rounded-md border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Back to Sources
              </button>
              <button
                type="button"
                disabled={!previewNormalization || previewNormalization.records.length === 0}
                onClick={handleConfirmImport}
                className="h-9 rounded-md bg-blue-700 px-4 text-xs font-medium text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Import{' '}
                {previewNormalization ? previewNormalization.records.length.toLocaleString() : 0}{' '}
                Rows
              </button>
            </>
          ) : (
            <>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                All file imports stay client-side for speed and privacy.
              </span>
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-md border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
