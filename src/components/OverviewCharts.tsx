import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import {
  BusinessInsight,
  DimensionMetric,
  FilterState,
  TimeGranularity,
  TimeSeriesPoint,
} from '../types/sales';
import {
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  formatPercent,
} from '../utils/analytics';

interface OverviewChartsProps {
  timeSeries: TimeSeriesPoint[];
  granularity: TimeGranularity;
  onGranularityChange: (g: TimeGranularity) => void;
  products: DimensionMetric[];
  categories: DimensionMetric[];
  channels: DimensionMetric[];
  regions: DimensionMetric[];
  insights: BusinessInsight[];
  filters: FilterState;
  isDark: boolean;
  onToggleFilter: (dim: 'products' | 'categories' | 'channels' | 'regions', value: string) => void;
  onNavigateInsights: () => void;
}

const CHART_SERIES_COLORS = ['#1D4ED8', '#059669', '#D97706', '#6366F1', '#0891B2', '#64748B'];

export function OverviewCharts({
  timeSeries,
  granularity,
  onGranularityChange,
  products,
  categories,
  channels,
  regions,
  insights,
  filters,
  isDark,
  onToggleFilter,
  onNavigateInsights,
}: OverviewChartsProps) {
  const [trendMode, setTrendMode] = useState<'rev_profit' | 'cumulative' | 'orders'>('rev_profit');
  const [chartType, setChartType] = useState<'area' | 'bar'>('area');
  const [mixTab, setMixTab] = useState<'category' | 'channel'>('category');

  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#CBD5E1',
    borderRadius: '6px',
    fontSize: '12px',
    color: isDark ? '#F1F5F9' : '#0F172A',
    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
  };

  const topProducts = products.slice(0, 8);
  const activeMixData = mixTab === 'category' ? categories : channels;
  const activeMixFilterKey = mixTab === 'category' ? 'categories' : 'channels';
  const activeMixSelected = filters[activeMixFilterKey];

  return (
    <div className="space-y-6">
      {/* 1. Primary Focal Anchor: Revenue & Profit Trend */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Revenue &amp; Profitability Trajectory
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {timeSeries.length} {granularity} periods shown ·{' '}
              {trendMode === 'rev_profit'
                ? 'Comparing gross revenue against net gross profit'
                : trendMode === 'cumulative'
                ? 'Running cumulative revenue across active range'
                : 'Order count and unit throughput by period'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Metric Mode Selector */}
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-800 dark:bg-slate-950">
              {(
                [
                  { id: 'rev_profit', label: 'Rev & Profit' },
                  { id: 'cumulative', label: 'Cumulative' },
                  { id: 'orders', label: 'Orders' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTrendMode(m.id)}
                  className={`rounded px-2.5 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                    trendMode === m.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Chart Type Selector */}
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-800 dark:bg-slate-950">
              {(['area', 'bar'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setChartType(t)}
                  className={`rounded px-2.5 py-1 font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                    chartType === t
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Granularity Selector */}
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-800 dark:bg-slate-950">
              {(['day', 'week', 'month', 'quarter'] as TimeGranularity[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => onGranularityChange(g)}
                  className={`rounded px-2.5 py-1 font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                    granularity === g
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 h-[310px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'area' ? (
              <AreaChart data={timeSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="profitFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={{ stroke: gridColor }}
                  tickLine={false}
                  minTickGap={20}
                />
                <YAxis
                  tick={{ fill: tickColor, fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                  tickFormatter={(v) =>
                    trendMode === 'orders' ? formatNumber(v) : formatCompactCurrency(v)
                  }
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown, name: unknown) => {
                    const num = Number(value ?? 0);
                    const label = String(name ?? '');
                    if (trendMode === 'orders') return [formatNumber(num), label];
                    return [formatCurrency(num), label];
                  }}
                />
                {trendMode === 'rev_profit' && (
                  <>
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="Revenue"
                      stroke="#1D4ED8"
                      strokeWidth={2}
                      fill="url(#revFill)"
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="profit"
                      name="Gross Profit"
                      stroke="#059669"
                      strokeWidth={2}
                      fill="url(#profitFill)"
                      isAnimationActive={false}
                    />
                  </>
                )}
                {trendMode === 'cumulative' && (
                  <Area
                    type="monotone"
                    dataKey="cumulativeRevenue"
                    name="Cumulative Revenue"
                    stroke="#1D4ED8"
                    strokeWidth={2}
                    fill="url(#revFill)"
                    isAnimationActive={false}
                  />
                )}
                {trendMode === 'orders' && (
                  <>
                    <Area
                      type="monotone"
                      dataKey="units"
                      name="Units Sold"
                      stroke="#6366F1"
                      strokeWidth={2}
                      fill="url(#revFill)"
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="orders"
                      name="Orders"
                      stroke="#1D4ED8"
                      strokeWidth={2}
                      fill="url(#profitFill)"
                      isAnimationActive={false}
                    />
                  </>
                )}
              </AreaChart>
            ) : (
              <BarChart data={timeSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={{ stroke: gridColor }}
                  tickLine={false}
                  minTickGap={20}
                />
                <YAxis
                  tick={{ fill: tickColor, fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                  tickFormatter={(v) =>
                    trendMode === 'orders' ? formatNumber(v) : formatCompactCurrency(v)
                  }
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown, name: unknown) => {
                    const num = Number(value ?? 0);
                    const label = String(name ?? '');
                    if (trendMode === 'orders') return [formatNumber(num), label];
                    return [formatCurrency(num), label];
                  }}
                />
                {trendMode === 'rev_profit' && (
                  <>
                    <Bar dataKey="revenue" name="Revenue" fill="#1D4ED8" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="profit" name="Gross Profit" fill="#059669" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                  </>
                )}
                {trendMode === 'cumulative' && (
                  <Bar dataKey="cumulativeRevenue" name="Cumulative Revenue" fill="#1D4ED8" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                )}
                {trendMode === 'orders' && (
                  <>
                    <Bar dataKey="orders" name="Orders" fill="#1D4ED8" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="units" name="Units Sold" fill="#059669" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                  </>
                )}
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Clean Legend Row */}
        <div className="mt-3 flex flex-wrap items-center gap-5 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
          {trendMode === 'rev_profit' && (
            <>
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-xs bg-blue-700" />
                Revenue
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
                Gross Profit
              </span>
            </>
          )}
          {trendMode === 'cumulative' && (
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-xs bg-blue-700" />
              Cumulative Revenue
            </span>
          )}
          {trendMode === 'orders' && (
            <>
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-xs bg-blue-700" />
                Order Count
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-xs bg-indigo-500" />
                Units Sold
              </span>
            </>
          )}
        </div>
      </section>

      {/* 2. Top-Performing Products & Category/Channel Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Top-Performing Products */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Top-Performing Products
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Ranked by net revenue · Click any product row to cross-filter
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
              Top {topProducts.length} of {products.length}
            </span>
          </div>

          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800/80">
            {topProducts.map((prod) => {
              const maxRev = topProducts[0]?.revenue || 1;
              const widthPct = Math.max(4, (prod.revenue / maxRev) * 100);
              const isSelected = filters.products.includes(prod.name);
              const isDimmed = filters.products.length > 0 && !isSelected;

              return (
                <button
                  key={prod.name}
                  type="button"
                  onClick={() => onToggleFilter('products', prod.name)}
                  className={`group flex w-full flex-col gap-1.5 py-2.5 text-left transition-opacity hover:bg-slate-50/80 dark:hover:bg-slate-800/40 ${
                    isDimmed ? 'opacity-45' : 'opacity-100'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="min-w-0">
                      <span
                        className={`block truncate text-sm font-medium ${
                          isSelected
                            ? 'text-blue-700 dark:text-blue-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {prod.name}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {prod.category} · {formatNumber(prod.units)} units · {formatPercent(prod.marginPct)} margin
                      </span>
                    </div>
                    <div className="shrink-0 text-right font-mono tabular-nums">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {formatCurrency(prod.revenue)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {formatPercent(prod.sharePct)} share
                      </div>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-xs bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-xs transition-colors ${
                        isSelected
                          ? 'bg-blue-600'
                          : 'bg-blue-700/85 group-hover:bg-blue-700 dark:bg-blue-500'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Category & Channel Mix */}
        <section className="flex flex-col rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Revenue Mix
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Click slice or row to cross-filter
              </p>
            </div>
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-800 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setMixTab('category')}
                className={`rounded px-2.5 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mixTab === 'category'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Category
              </button>
              <button
                type="button"
                onClick={() => setMixTab('channel')}
                className={`rounded px-2.5 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mixTab === 'channel'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Channel
              </button>
            </div>
          </div>

          <div className="mt-3 h-[195px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={activeMixData}
                  dataKey="revenue"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={84}
                  paddingAngle={2}
                  isAnimationActive={false}
                  onClick={(entry) => {
                    if (entry && entry.name) {
                      onToggleFilter(activeMixFilterKey, String(entry.name));
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  {activeMixData.map((entry, idx) => {
                    const selected = activeMixSelected.includes(entry.name);
                    const dimmed = activeMixSelected.length > 0 && !selected;
                    return (
                      <Cell
                        key={entry.name}
                        fill={CHART_SERIES_COLORS[idx % CHART_SERIES_COLORS.length]}
                        fillOpacity={dimmed ? 0.3 : 1}
                        stroke={isDark ? '#0F172A' : '#FFFFFF'}
                        strokeWidth={2}
                      />
                    );
                  })}
                </Pie>
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown) => [formatCurrency(Number(value ?? 0)), 'Revenue']}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800/80">
            {activeMixData.map((item, idx) => {
              const selected = activeMixSelected.includes(item.name);
              const dimmed = activeMixSelected.length > 0 && !selected;
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => onToggleFilter(activeMixFilterKey, item.name)}
                  className={`flex w-full items-center justify-between gap-2 py-2 text-left text-xs transition-opacity hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                    dimmed ? 'opacity-45' : 'opacity-100'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-xs"
                      style={{ backgroundColor: CHART_SERIES_COLORS[idx % CHART_SERIES_COLORS.length] }}
                    />
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                      {item.name}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">
                      {formatPercent(item.marginPct)} mgn
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {formatCompactCurrency(item.revenue)}
                    </span>
                    <span className="w-11 text-right text-slate-500 dark:text-slate-400">
                      {formatPercent(item.sharePct)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* 3. Regional Performance & Executive Insights Snapshot */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Regional Revenue vs Gross Margin */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 pb-3.5 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Regional Revenue &amp; Margin
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Bar: Revenue · Line: Gross Margin % · Click a region to filter
            </p>
          </div>

          <div className="mt-4 h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={regions} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={{ stroke: gridColor }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fill: tickColor, fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                  tickFormatter={(v) => formatCompactCurrency(v)}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fill: tickColor, fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown, name: unknown) => {
                    const num = Number(value ?? 0);
                    const label = String(name ?? '');
                    if (label === 'Gross Margin') return [`${num.toFixed(1)}%`, label];
                    return [formatCurrency(num), label];
                  }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="revenue"
                  name="Revenue"
                  radius={[3, 3, 0, 0]}
                  barSize={38}
                  isAnimationActive={false}
                  onClick={(entry) => {
                    if (entry && entry.name) {
                      onToggleFilter('regions', String(entry.name));
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  {regions.map((reg) => {
                    const selected = filters.regions.includes(reg.name);
                    const dimmed = filters.regions.length > 0 && !selected;
                    return (
                      <Cell
                        key={reg.name}
                        fill="#1D4ED8"
                        fillOpacity={dimmed ? 0.3 : 0.9}
                      />
                    );
                  })}
                </Bar>
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="marginPct"
                  name="Gross Margin"
                  stroke="#059669"
                  strokeWidth={2}
                  dot={{ r: 4, fill: '#059669' }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Executive Business Insights Snapshot */}
        <section className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Generated Business Insights
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Calculated directly from active filtered records
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateInsights}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 dark:text-blue-400"
              >
                <span>All insights &amp; formulas</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {insights.slice(0, 3).map((ins) => (
                <div key={ins.id} className="py-3 first:pt-1 last:pb-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {ins.domain}
                    </span>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        ins.tone === 'positive'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : ins.tone === 'warning'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {ins.metricLabel}: {ins.metricValue}
                    </span>
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {ins.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {ins.summary}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
