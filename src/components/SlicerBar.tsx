import React, { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronDown, RotateCcw, Search, X } from 'lucide-react';
import { FilterState } from '../types/sales';

interface MultiSelectDropdownProps {
  label: string;
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
}

function MultiSelectDropdown({ label, options, selected, onChange }: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleEsc(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEsc);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const toggleOption = (opt: string) => {
    if (selected.includes(opt)) {
      onChange(selected.filter((x) => x !== opt));
    } else {
      onChange([...selected, opt]);
    }
  };

  const activeCount = selected.length;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
          activeCount > 0
            ? 'border-blue-600/40 bg-blue-50 text-blue-800 dark:border-blue-400/40 dark:bg-blue-950/60 dark:text-blue-200'
            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-slate-100'
        }`}
      >
        <span>{label}</span>
        {activeCount > 0 && (
          <span className="font-mono tabular-nums text-[11px] font-semibold">
            ({activeCount})
          </span>
        )}
        <ChevronDown className="h-3.5 w-3.5 opacity-70" />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-40 mt-1.5 w-60 rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2 text-xs dark:border-slate-800">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              {label} ({options.length})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChange(options)}
                className="text-blue-600 hover:underline dark:text-blue-400"
              >
                All
              </button>
              <span className="text-slate-300 dark:text-slate-700">/</span>
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-slate-500 hover:text-slate-900 hover:underline dark:text-slate-400 dark:hover:text-slate-100"
              >
                Clear
              </button>
            </div>
          </div>
          <div className="max-h-60 overflow-y-auto p-1.5">
            {options.length === 0 ? (
              <div className="px-2 py-3 text-xs text-slate-500">No values available</div>
            ) : (
              options.map((opt) => {
                const checked = selected.includes(opt);
                return (
                  <label
                    key={opt}
                    className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/70"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleOption(opt)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
                    />
                    <span className="truncate">{opt}</span>
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface SlicerBarProps {
  filters: FilterState;
  minDate: string;
  maxDate: string;
  options: {
    regions: string[];
    categories: string[];
    channels: string[];
    products: string[];
    salesReps: string[];
  };
  filteredCount: number;
  totalCount: number;
  onChange: (next: FilterState) => void;
  onReset: () => void;
}

export function SlicerBar({
  filters,
  minDate,
  maxDate,
  options,
  filteredCount,
  totalCount,
  onChange,
  onReset,
}: SlicerBarProps) {
  const year = maxDate ? maxDate.slice(0, 4) : '2026';

  const activePreset = (() => {
    if (filters.dateStart === minDate && filters.dateEnd === maxDate) return 'ALL';
    if (filters.dateStart === `${year}-01-01` && filters.dateEnd === `${year}-03-31`) return 'Q1';
    if (filters.dateStart === `${year}-04-01` && filters.dateEnd === `${year}-06-30`) return 'Q2';
    if (filters.dateStart === `${year}-07-01` && filters.dateEnd === `${year}-09-30`) return 'Q3';
    if (filters.dateStart === `${year}-10-01` && filters.dateEnd === `${year}-12-31`) return 'Q4';
    return 'CUSTOM';
  })();

  const applyPreset = (preset: 'ALL' | 'Q1' | 'Q2' | 'Q3' | 'Q4') => {
    if (preset === 'ALL') {
      onChange({ ...filters, dateStart: minDate, dateEnd: maxDate });
      return;
    }
    const ranges: Record<'Q1' | 'Q2' | 'Q3' | 'Q4', [string, string]> = {
      Q1: [`${year}-01-01`, `${year}-03-31`],
      Q2: [`${year}-04-01`, `${year}-06-30`],
      Q3: [`${year}-07-01`, `${year}-09-30`],
      Q4: [`${year}-10-01`, `${year}-12-31`],
    };
    const [dateStart, dateEnd] = ranges[preset];
    onChange({ ...filters, dateStart, dateEnd });
  };

  const hasActiveFilters =
    filters.dateStart !== minDate ||
    filters.dateEnd !== maxDate ||
    filters.regions.length > 0 ||
    filters.categories.length > 0 ||
    filters.channels.length > 0 ||
    filters.products.length > 0 ||
    filters.salesReps.length > 0 ||
    filters.search.trim().length > 0;

  const activeTags: { key: string; label: string; remove: () => void }[] = [
    ...filters.regions.map((v) => ({
      key: `region-${v}`,
      label: `Region: ${v}`,
      remove: () => onChange({ ...filters, regions: filters.regions.filter((x) => x !== v) }),
    })),
    ...filters.categories.map((v) => ({
      key: `category-${v}`,
      label: `Category: ${v}`,
      remove: () => onChange({ ...filters, categories: filters.categories.filter((x) => x !== v) }),
    })),
    ...filters.channels.map((v) => ({
      key: `channel-${v}`,
      label: `Channel: ${v}`,
      remove: () => onChange({ ...filters, channels: filters.channels.filter((x) => x !== v) }),
    })),
    ...filters.products.map((v) => ({
      key: `product-${v}`,
      label: `Product: ${v}`,
      remove: () => onChange({ ...filters, products: filters.products.filter((x) => x !== v) }),
    })),
    ...filters.salesReps.map((v) => ({
      key: `rep-${v}`,
      label: `Rep: ${v}`,
      remove: () => onChange({ ...filters, salesReps: filters.salesReps.filter((x) => x !== v) }),
    })),
  ];

  return (
    <section
      aria-label="Interactive Filters and Slicers"
      className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Quarter / Period segmented selector */}
        <div
          role="group"
          aria-label="Period presets"
          className="inline-flex h-9 items-center rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-950"
        >
          {(['ALL', 'Q1', 'Q2', 'Q3', 'Q4'] as const).map((preset) => {
            const active = activePreset === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => applyPreset(preset)}
                className={`h-full rounded px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {preset === 'ALL' ? 'All' : preset}
              </button>
            );
          })}
        </div>

        {/* Explicit Date Range */}
        <div className="flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <input
            type="date"
            aria-label="Start date"
            value={filters.dateStart}
            min={minDate}
            max={filters.dateEnd || maxDate}
            onChange={(e) => onChange({ ...filters, dateStart: e.target.value })}
            className="w-[110px] bg-transparent font-mono text-xs text-slate-800 outline-none dark:text-slate-200"
          />
          <span className="text-slate-400">–</span>
          <input
            type="date"
            aria-label="End date"
            value={filters.dateEnd}
            min={filters.dateStart || minDate}
            max={maxDate}
            onChange={(e) => onChange({ ...filters, dateEnd: e.target.value })}
            className="w-[110px] bg-transparent font-mono text-xs text-slate-800 outline-none dark:text-slate-200"
          />
        </div>

        {/* Multi-select Slicers */}
        <MultiSelectDropdown
          label="Region"
          options={options.regions}
          selected={filters.regions}
          onChange={(regions) => onChange({ ...filters, regions })}
        />
        <MultiSelectDropdown
          label="Category"
          options={options.categories}
          selected={filters.categories}
          onChange={(categories) => onChange({ ...filters, categories })}
        />
        <MultiSelectDropdown
          label="Channel"
          options={options.channels}
          selected={filters.channels}
          onChange={(channels) => onChange({ ...filters, channels })}
        />
        <MultiSelectDropdown
          label="Sales Rep"
          options={options.salesReps}
          selected={filters.salesReps}
          onChange={(salesReps) => onChange({ ...filters, salesReps })}
        />

        {/* Quick Search */}
        <div className="relative ml-auto flex min-w-[180px] flex-1 items-center sm:max-w-[240px]">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder="Search products, clients..."
            aria-label="Search transactions"
            className="h-9 w-full rounded-md border border-slate-200 bg-slate-50 pl-8 pr-7 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500 dark:focus:bg-slate-900"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => onChange({ ...filters, search: '' })}
              aria-label="Clear search"
              className="absolute right-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Active Slice Readout & Removable Cross-Filter Controls */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
            {filteredCount.toLocaleString()} of {totalCount.toLocaleString()} transactions
          </span>
          {activeTags.length > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <div className="flex flex-wrap items-center gap-2">
                {activeTags.map((tag) => (
                  <button
                    key={tag.key}
                    type="button"
                    onClick={tag.remove}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 hover:underline dark:text-blue-400 dark:hover:text-blue-300"
                    title="Click to remove filter"
                  >
                    <span>{tag.label}</span>
                    <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <span className="hidden text-[11px] text-slate-400 md:inline dark:text-slate-500">
          Tip: Click any bar or segment in charts below to cross-filter
        </span>
      </div>
    </section>
  );
}
