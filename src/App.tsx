import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  Layers,
  Lightbulb,
  Menu,
  Moon,
  Sun,
  Table2,
  Upload,
  X,
} from 'lucide-react';
import { DataLedgerView } from './components/DataLedgerView';
import { ImportModal } from './components/ImportModal';
import { InsightsAndKpiLab } from './components/InsightsAndKpiLab';
import { KpiStrip } from './components/KpiStrip';
import { OverviewCharts } from './components/OverviewCharts';
import { ProductsMixView } from './components/ProductsMixView';
import { SlicerBar } from './components/SlicerBar';
import { SAMPLE_DATASETS } from './data/sampleDatasets';
import {
  DatasetMeta,
  FilterState,
  NavSection,
  SalesRecord,
  TimeGranularity,
} from './types/sales';
import {
  applyFilters,
  computeCrossTab,
  computeDimensionBreakdown,
  computeKpis,
  computeTimeSeries,
  createEmptyFilters,
  generateBusinessInsights,
  getDateBounds,
  getDistinctValues,
} from './utils/analytics';
import { exportRecordsToExcel } from './utils/dataParser';

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'products', label: 'Products & Mix', icon: Layers },
  { id: 'insights', label: 'Insights & KPIs', icon: Lightbulb },
  { id: 'ledger', label: 'Data Ledger', icon: Table2 },
];

export default function App() {
  const initialBundle = SAMPLE_DATASETS[0];

  const [records, setRecords] = useState<SalesRecord[]>(initialBundle.records);
  const [datasetMeta, setDatasetMeta] = useState<DatasetMeta>(initialBundle.meta);
  const [filters, setFilters] = useState<FilterState>(() =>
    createEmptyFilters(initialBundle.records)
  );
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [granularity, setGranularity] = useState<TimeGranularity>('month');
  const [importOpen, setImportOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  const { minDate, maxDate } = useMemo(() => getDateBounds(records), [records]);
  const distinctOptions = useMemo(() => getDistinctValues(records), [records]);

  const filteredRecords = useMemo(
    () => applyFilters(records, filters),
    [records, filters]
  );

  const kpis = useMemo(() => computeKpis(filteredRecords), [filteredRecords]);
  const timeSeries = useMemo(
    () => computeTimeSeries(filteredRecords, granularity),
    [filteredRecords, granularity]
  );
  const productBreakdown = useMemo(
    () => computeDimensionBreakdown(filteredRecords, 'product'),
    [filteredRecords]
  );
  const categoryBreakdown = useMemo(
    () => computeDimensionBreakdown(filteredRecords, 'category'),
    [filteredRecords]
  );
  const channelBreakdown = useMemo(
    () => computeDimensionBreakdown(filteredRecords, 'channel'),
    [filteredRecords]
  );
  const regionBreakdown = useMemo(
    () => computeDimensionBreakdown(filteredRecords, 'region'),
    [filteredRecords]
  );
  const repBreakdown = useMemo(
    () => computeDimensionBreakdown(filteredRecords, 'salesRep'),
    [filteredRecords]
  );
  const crossTab = useMemo(
    () => computeCrossTab(filteredRecords, 'category', 'channel'),
    [filteredRecords]
  );
  const insights = useMemo(
    () => generateBusinessInsights(filteredRecords, kpis),
    [filteredRecords, kpis]
  );

  const handleLoadDataset = (nextRecords: SalesRecord[], nextMeta: DatasetMeta) => {
    setRecords(nextRecords);
    setDatasetMeta(nextMeta);
    setFilters(createEmptyFilters(nextRecords));
    setGranularity('month');
  };

  const handleResetFilters = () => {
    setFilters(createEmptyFilters(records));
  };

  const handleToggleDimensionFilter = (
    dim: 'products' | 'categories' | 'channels' | 'regions' | 'salesReps',
    value: string
  ) => {
    setFilters((prev) => {
      const current = prev[dim];
      const exists = current.includes(value);
      return {
        ...prev,
        [dim]: exists ? current.filter((x) => x !== value) : [...current, value],
      };
    });
  };

  const handleCrossFilterCell = (category: string, channel: string) => {
    setFilters((prev) => {
      const samePair =
        prev.categories.length === 1 &&
        prev.categories[0] === category &&
        prev.channels.length === 1 &&
        prev.channels[0] === channel;
      if (samePair) {
        return { ...prev, categories: [], channels: [] };
      }
      return { ...prev, categories: [category], channels: [channel] };
    });
  };

  const activeNavLabel = NAV_ITEMS.find((item) => item.id === activeNav)?.label ?? 'Overview';

  const handleExportWorkbook = () => {
    const slug = datasetMeta.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    exportRecordsToExcel(filteredRecords, `${slug || 'sales'}_report.xlsx`);
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar (248px) */}
      <aside className="hidden w-[248px] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-slate-900">
        {/* Brand Wordmark */}
        <div className="flex h-14 items-center border-b border-slate-200 px-5 dark:border-slate-800">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap dark:text-slate-50">
            RevLedger
          </span>
        </div>

        {/* Primary Views Navigation */}
        <nav aria-label="Workspace sections" className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          {/* Sample Datasets Quick Switcher */}
          <div className="pt-6">
            <div className="px-3 pb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              Sample Datasets
            </div>
            <div className="space-y-0.5">
              {SAMPLE_DATASETS.map((bundle) => {
                const isCurrent = datasetMeta.id === bundle.meta.id;
                return (
                  <button
                    key={bundle.meta.id}
                    type="button"
                    onClick={() => handleLoadDataset(bundle.records, bundle.meta)}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-1.5 text-left text-xs transition-colors ${
                      isCurrent
                        ? 'font-semibold text-blue-700 dark:text-blue-400'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                    }`}
                  >
                    <span className="truncate">{bundle.meta.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Active Dataset Metadata & Theme Toggle Footer */}
        <div className="border-t border-slate-200 px-4 py-3.5 text-xs dark:border-slate-800">
          <div className="flex items-start gap-2 text-slate-600 dark:text-slate-400">
            <FileSpreadsheet className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <div className="min-w-0">
              <div className="truncate font-medium text-slate-800 dark:text-slate-200">
                {datasetMeta.name}
              </div>
              <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                {datasetMeta.source} · {datasetMeta.rowCount.toLocaleString()} rows
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Appearance</span>
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-64 flex-col bg-white dark:bg-slate-900">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
              <span className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                RevLedger
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium ${
                      active
                        ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <div className="pt-4">
                <div className="px-3 pb-1.5 text-xs font-medium text-slate-500">
                  Sample Datasets
                </div>
                {SAMPLE_DATASETS.map((bundle) => (
                  <button
                    key={bundle.meta.id}
                    type="button"
                    onClick={() => {
                      handleLoadDataset(bundle.records, bundle.meta);
                      setMobileMenuOpen(false);
                    }}
                    className={`block w-full truncate rounded-md px-3 py-2 text-left text-xs ${
                      datasetMeta.id === bundle.meta.id
                        ? 'font-semibold text-blue-700 dark:text-blue-400'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {bundle.meta.name}
                  </button>
                ))}
              </div>
            </nav>
            <div className="border-t border-slate-200 p-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsDark((d) => !d)}
                className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-200 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span>Switch to {isDark ? 'Light' : 'Dark'} Mode</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb on Left, Primary Actions on Right */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden truncate text-slate-500 sm:inline dark:text-slate-400">
                {datasetMeta.name}
              </span>
              <span className="hidden text-slate-300 sm:inline dark:text-slate-700">/</span>
              <h1 className="truncate font-semibold text-slate-900 dark:text-slate-100">
                {activeNavLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportWorkbook}
              disabled={filteredRecords.length === 0}
              className="hidden h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 whitespace-nowrap shrink-0 sm:inline-flex dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-blue-700 px-3.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import Data</span>
            </button>
          </div>
        </header>

        {/* Interactive Slicer Toolbar */}
        <SlicerBar
          filters={filters}
          minDate={minDate}
          maxDate={maxDate}
          options={distinctOptions}
          filteredCount={filteredRecords.length}
          totalCount={records.length}
          onChange={setFilters}
          onReset={handleResetFilters}
        />

        {/* Workspace Viewport */}
        <main className="flex-1 px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-[1320px] space-y-6">
            {filteredRecords.length === 0 ? (
              <section className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  No transactions match the current slicers
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                  Broaden your date range, remove one of the active dimension filters, or import a new dataset to resume analysis.
                </p>
                <div className="mt-5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="h-9 rounded-md bg-blue-700 px-4 text-xs font-medium text-white hover:bg-blue-800"
                  >
                    Reset All Filters
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportOpen(true)}
                    className="h-9 rounded-md border border-slate-300 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Import Data
                  </button>
                </div>
              </section>
            ) : (
              <>
                {/* Always-visible KPI Summary Strip across analytics tabs */}
                <KpiStrip kpis={kpis} hasEstimatedCost={datasetMeta.hasEstimatedCost} />

                {activeNav === 'overview' && (
                  <OverviewCharts
                    timeSeries={timeSeries}
                    granularity={granularity}
                    onGranularityChange={setGranularity}
                    products={productBreakdown}
                    categories={categoryBreakdown}
                    channels={channelBreakdown}
                    regions={regionBreakdown}
                    insights={insights}
                    filters={filters}
                    isDark={isDark}
                    onToggleFilter={handleToggleDimensionFilter}
                    onNavigateInsights={() => setActiveNav('insights')}
                  />
                )}

                {activeNav === 'products' && (
                  <ProductsMixView
                    products={productBreakdown}
                    salesReps={repBreakdown}
                    crossTab={crossTab}
                    avgMarginPct={kpis.grossMarginPct}
                    isDark={isDark}
                    onCrossFilterCell={handleCrossFilterCell}
                    onToggleProduct={(p) => handleToggleDimensionFilter('products', p)}
                    onToggleRep={(r) => handleToggleDimensionFilter('salesReps', r)}
                  />
                )}

                {activeNav === 'insights' && (
                  <InsightsAndKpiLab
                    insights={insights}
                    kpis={kpis}
                    products={productBreakdown}
                  />
                )}

                {activeNav === 'ledger' && (
                  <DataLedgerView
                    records={filteredRecords}
                    datasetName={datasetMeta.name}
                  />
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Multi-Source Data Import Modal */}
      <ImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onImportComplete={handleLoadDataset}
      />
    </div>
  );
}
