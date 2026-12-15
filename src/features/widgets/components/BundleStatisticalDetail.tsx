import { useState } from 'react';
import { BarChart2, ChevronDown, ChevronUp } from 'lucide-react';
import { usePostHog } from 'posthog-js/react';

import type { BundleCellContext, BundleCellIndicator } from '@/api/types';
import type { Indicator } from '@/features/widgets/types/indicator.types';
import {
  describeIndicator,
  groupHeading,
} from '../utils/bundleIndicatorDetail';

interface BundleRow {
  meta: Indicator;
  cell: BundleCellIndicator;
}

function IndicatorRow({
  row,
  profileTerm,
  tokens,
  minGroupSize,
}: {
  row: BundleRow;
  profileTerm: string | null;
  tokens: Record<string, string> | null;
  minGroupSize: number;
}) {
  const { meta, cell } = row;
  const { value, reading, percentile } = describeIndicator(
    cell,
    profileTerm,
    tokens,
    minGroupSize,
  );

  return (
    <div
      className="border-b border-gray-100"
      data-testid={`bundle-stat-${meta.key}`}
    >
      <div className="grid grid-cols-[1fr_auto] gap-2 items-start px-3 pt-2 pb-1">
        <div>
          <span className="text-xs text-gray-800">{meta.label}</span>
          {meta.units && (
            <span className="ml-1 text-[10px] text-gray-400">
              ({meta.units})
            </span>
          )}
          {meta.description && (
            <p className="text-[10px] text-gray-400 leading-snug mt-0.5">
              {meta.description}
            </p>
          )}
        </div>
        <div className="text-right">
          {value !== null && (
            <div className="text-xs font-medium text-gray-700 whitespace-nowrap">
              {value}
            </div>
          )}
          {percentile !== null && (
            <div className="text-[11px] text-gray-500 whitespace-nowrap">
              {percentile} percentile
            </div>
          )}
        </div>
      </div>
      {reading !== null && (
        <p className="px-3 pb-1 text-[11px] text-gray-500">{reading}</p>
      )}
      {percentile !== null && cell.percentile !== null && (
        <div className="mx-3 mb-2.5 h-[3px] bg-gray-100 rounded-full">
          <div
            className="h-[3px] rounded-sm min-w-1.5 bg-glowdex-teal"
            style={{ width: `${cell.percentile}%` }}
          />
        </div>
      )}
    </div>
  );
}

interface BundleStatisticalDetailProps {
  cell: BundleCellContext;
  /** `indicators.csv` rows with `show_in_app` true, in file order. */
  indicators: Indicator[];
  /** `{token}` values from the bundle's `manifest.json`; null until loaded. */
  tokens: Record<string, string> | null;
  /** Fewest tiles to rank among before a percentile is shown. */
  minGroupSize: number;
  selectedCellId?: number | null;
}

/**
 * Statistical detail for a dataset with a context bundle (GLO-241): labels,
 * groups, units and definitions from `indicators.csv`, per-tile values and
 * bands from `GET /statistics/:id`. Nothing comes from the legacy constants
 * in `indicatorStats.ts`.
 */
export function BundleStatisticalDetail({
  cell,
  indicators,
  tokens,
  minGroupSize,
  selectedCellId,
}: BundleStatisticalDetailProps) {
  const posthog = usePostHog();
  const [isOpen, setIsOpen] = useState(false);

  const byKey = new Map(cell.indicators.map((i) => [i.key, i]));
  const groups = new Map<string, BundleRow[]>();
  for (const meta of indicators) {
    const cellIndicator = byKey.get(meta.key);
    if (!cellIndicator) continue;
    const rows = groups.get(meta.dimension) ?? [];
    rows.push({ meta, cell: cellIndicator });
    groups.set(meta.dimension, rows);
  }
  if (groups.size === 0) return null;

  const profileTerm = tokens?.profile_term ?? null;

  return (
    <div data-testid="bundle-statistical-detail" className="mt-2">
      <button
        type="button"
        aria-expanded={isOpen}
        data-testid="toggle-button"
        onClick={() => {
          const next = !isOpen;
          setIsOpen(next);
          try {
            posthog?.capture('statistical_detail_toggled', {
              action: next ? 'expanded' : 'collapsed',
              expanded: next,
              cell_id:
                selectedCellId !== null && selectedCellId !== undefined
                  ? String(selectedCellId)
                  : null,
            });
          } catch (error) {
            console.error(
              'Failed to capture statistical_detail_toggled event:',
              error,
            );
          }
        }}
        className="flex items-center gap-1.5 text-xs font-medium text-[#0f6e56] hover:text-[#085041] transition-colors pt-2 border-t border-gray-100 w-full"
      >
        <BarChart2 size={13} />
        {isOpen ? 'Hide' : 'Show'} statistical detail
        {isOpen ? (
          <ChevronUp size={12} className="ml-auto" />
        ) : (
          <ChevronDown size={12} className="ml-auto" />
        )}
      </button>

      {isOpen && (
        <div
          data-testid="stats-panel"
          className="mt-2 border border-gray-100 rounded-lg overflow-hidden"
        >
          {[...groups].map(([group, rows]) => (
            <section key={group}>
              <div className="px-3 py-1.5 bg-gray-50 border-b border-gray-100">
                <h4 className="text-[11px] font-medium text-gray-500">
                  {groupHeading(group)}
                </h4>
              </div>
              {rows.map((row) => (
                <IndicatorRow
                  key={row.meta.key}
                  row={row}
                  profileTerm={profileTerm}
                  tokens={tokens}
                  minGroupSize={minGroupSize}
                />
              ))}
            </section>
          ))}

          {profileTerm && (
            <div className="px-3 py-2 bg-gray-50 border-t border-gray-100">
              <span className="text-[10px] text-gray-400">
                Percentiles are within this tile&apos;s {profileTerm}.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
