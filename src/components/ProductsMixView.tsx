import React, { useState } from 'react';
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { DimensionMetric } from '../types/sales';
import {
  CrossTabResult,
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  formatPercent,
} from '../utils/analytics';

interface ProductsMixViewProps {
  products: DimensionMetric[];
  salesReps: DimensionMetric[];
  crossTab: CrossTabResult;
  avgMarginPct: number;
  isDark: boolean;
  onCrossFilterCell: (category: string, channel: string) => void;
  onToggleProduct: (product: string) => void;
  onToggleRep: (rep: string) => void;
}

export function ProductsMixView({
  products,
  salesReps,
  crossTab,
  avgMarginPct,
  isDark,
  onCrossFilterCell,
  onToggleProduct,
  onToggleRep,
}: ProductsMixViewProps) {
  const [boardTab, setBoardTab] = useState<'products' | 'reps'>('products');
  const [sortBy, setSortBy] = useState<'revenue' | 'profit' | 'marginPct' | 'units' | 'aov'>('revenue');

  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#64748B';

  const activeRows = [...(boardTab === 'products' ? products : salesReps)].sort(
    (a, b) => b[sortBy] - a[sortBy]
  );

  const avgProductRev =
    products.length > 0 ? products.reduce((s, p) => s + p.revenue, 0) / products.length : 0;

  return (
    <div className="space-y-6">
      {/* Row 1: Revenue vs Margin Scatter + Category x Channel Cross-Tab */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Product Portfolio Profitability Scatter */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 xl:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 pb-3.5 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Product Revenue vs. Gross Margin
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Dashed crosshairs mark portfolio averages ({formatCompactCurrency(avgProductRev)} rev ·{' '}
              {formatPercent(avgMarginPct)} margin)
            </p>
          </div>

          <div className="mt-4 h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 16, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  type="number"
                  dataKey="revenue"
                  name="Revenue"
                  tick={{ fill: tickColor, fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  tickFormatter={(v) => formatCompactCurrency(v)}
                  axisLine={{ stroke: gridColor }}
                  tickLine={false}
                />
                <YAxis
                  type="number"
                  dataKey="marginPct"
                  name="Margin"
                  unit="%"
                  tick={{ fill: tickColor, fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <ZAxis type="number" dataKey="units" range={[60, 420]} name="Units" />
                <ReferenceLine x={avgProductRev} stroke="#94A3B8" strokeDasharray="4 4" />
                <ReferenceLine y={avgMarginPct} stroke="#94A3B8" strokeDasharray="4 4" />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const d = payload[0].payload as DimensionMetric;
                    return (
                      <div className="rounded-md border border-slate-200 bg-white p-3 text-xs shadow-md dark:border-slate-700 dark:bg-slate-900">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{d.name}</div>
                        {d.category && (
                          <div className="text-slate-500 dark:text-slate-400">{d.category}</div>
                        )}
                        <div className="mt-2 space-y-1 font-mono tabular-nums">
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-500">Revenue</span>
                            <span className="font-medium text-slate-900 dark:text-slate-100">
                              {formatCurrency(d.revenue)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-500">Gross Margin</span>
                            <span className="font-medium text-emerald-700 dark:text-emerald-400">
                              {formatPercent(d.marginPct)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-500">Units Sold</span>
                            <span className="font-medium text-slate-900 dark:text-slate-100">
                              {formatNumber(d.units)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Scatter
                  data={products}
                  fill="#1D4ED8"
                  fillOpacity={0.78}
                  isAnimationActive={false}
                  onClick={(node) => {
                    const payload = (node as { payload?: DimensionMetric } | null)?.payload;
                    if (payload?.name) onToggleProduct(payload.name);
                  }}
                  style={{ cursor: 'pointer' }}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Category x Channel Matrix */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 xl:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 pb-3.5 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Category × Channel Matrix
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Revenue and gross margin at each intersection · Click any cell to isolate slice
            </p>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 pr-3 text-left font-medium">Category</th>
                  {crossTab.cols.map((col) => (
                    <th key={col} className="px-2 py-2 text-right font-medium whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {crossTab.rows.map((row) => (
                  <tr key={row}>
                    <td className="py-2.5 pr-3 font-medium text-slate-800 whitespace-nowrap dark:text-slate-200">
                      {row}
                    </td>
                    {crossTab.cols.map((col) => {
                      const cell = crossTab.cells[row]?.[col];
                      const intensity =
                        crossTab.maxRevenue > 0 && cell ? cell.revenue / crossTab.maxRevenue : 0;
                      const bgAlpha = Math.round(intensity * 18) / 100;
                      return (
                        <td key={col} className="p-1 text-right">
                          <button
                            type="button"
                            onClick={() => onCrossFilterCell(row, col)}
                            disabled={!cell || cell.orders === 0}
                            style={{
                              backgroundColor:
                                cell && cell.revenue > 0
                                  ? `rgba(29, 78, 216, ${Math.max(0.03, bgAlpha)})`
                                  : undefined,
                            }}
                            className="w-full rounded px-2 py-2 text-right transition-colors hover:ring-1 hover:ring-blue-600/50 disabled:cursor-default disabled:opacity-40"
                          >
                            <div className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                              {cell && cell.revenue > 0 ? formatCompactCurrency(cell.revenue) : '—'}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                              {cell && cell.orders > 0 ? `${cell.marginPct.toFixed(0)}% mgn` : '0 ord'}
                            </div>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Row 2: Full Product / Sales Rep Leaderboard */}
      <section className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Performance Leaderboard
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Click any column metric to rank, or select a row to filter the entire dashboard
            </p>
          </div>
          <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-800 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setBoardTab('products')}
              className={`rounded px-3 py-1.5 font-medium transition-colors whitespace-nowrap shrink-0 ${
                boardTab === 'products'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Products ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setBoardTab('reps')}
              className={`rounded px-3 py-1.5 font-medium transition-colors whitespace-nowrap shrink-0 ${
                boardTab === 'reps'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Sales Reps ({salesReps.length})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-5 py-2.5 text-left font-medium">
                  {boardTab === 'products' ? 'Product' : 'Sales Representative'}
                </th>
                {boardTab === 'products' && (
                  <th className="px-3 py-2.5 text-left font-medium">Category</th>
                )}
                {(
                  [
                    { key: 'revenue', label: 'Revenue' },
                    { key: 'profit', label: 'Gross Profit' },
                    { key: 'marginPct', label: 'Margin %' },
                    { key: 'units', label: 'Units' },
                    { key: 'aov', label: 'AOV' },
                  ] as const
                ).map((col) => (
                  <th key={col.key} className="px-3 py-2.5 text-right font-medium whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSortBy(col.key)}
                      className={`hover:text-slate-900 dark:hover:text-slate-100 ${
                        sortBy === col.key ? 'font-semibold text-blue-700 dark:text-blue-400' : ''
                      }`}
                    >
                      {col.label} {sortBy === col.key ? '↓' : ''}
                    </button>
                  </th>
                ))}
                <th className="px-5 py-2.5 text-right font-medium">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800/80">
              {activeRows.map((row) => (
                <tr
                  key={row.name}
                  onClick={() =>
                    boardTab === 'products' ? onToggleProduct(row.name) : onToggleRep(row.name)
                  }
                  className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                    {row.name}
                  </td>
                  {boardTab === 'products' && (
                    <td className="px-3 py-3 text-slate-500 dark:text-slate-400">
                      {row.category}
                    </td>
                  )}
                  <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {formatCurrency(row.revenue)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-slate-700 tabular-nums dark:text-slate-300">
                    {formatCurrency(row.profit)}
                  </td>
                  <td
                    className={`px-3 py-3 text-right font-mono font-medium tabular-nums ${
                      row.marginPct >= avgMarginPct
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {formatPercent(row.marginPct)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-slate-700 tabular-nums dark:text-slate-300">
                    {formatNumber(row.units)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-slate-700 tabular-nums dark:text-slate-300">
                    {formatCurrency(row.aov)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-slate-500 tabular-nums dark:text-slate-400">
                    {formatPercent(row.sharePct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
