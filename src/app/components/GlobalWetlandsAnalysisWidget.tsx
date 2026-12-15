import { AlertTriangle } from 'lucide-react';
import type { EnrichedGridCell } from '../types/app.types';
import type { DistributionsByDimension } from '@/features/widgets/types/indicator.types';

import { GroupedViolinPlot } from '@/features/widgets/components/ViolinPlot';
import type { AIStatisticalIndicatorSummary } from '@/api';

interface GlobalWetlandsAnalysisWidgetProps {
  selectedCell: EnrichedGridCell | null;
  distributions: DistributionsByDimension;
  statisticalSummaries?: AIStatisticalIndicatorSummary[];
  isLoading: boolean;
  /** A dataset with a context bundle says "tile" (GLO-250); legacy says "cell". */
  isBundle?: boolean;
}

export function GlobalWetlandsAnalysisWidget({
  selectedCell,
  distributions,
  statisticalSummaries,
  isLoading,
  isBundle = false,
}: GlobalWetlandsAnalysisWidgetProps) {
  if (isLoading) {
    return (
      <div className="space-y-4 py-2">
        <div className="h-4 bg-gray-100 rounded-md animate-pulse w-3/4" />
        <div className="space-y-2">
          <div className="h-32 bg-gray-50 rounded-lg animate-pulse" />
          <div className="flex justify-between space-x-2">
            <div className="h-4 bg-gray-100 rounded animate-pulse w-1/4" />
            <div className="h-4 bg-gray-100 rounded animate-pulse w-1/4" />
          </div>
        </div>
        <div className="h-24 bg-gray-50 rounded-lg animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pt-1">
      {selectedCell && !selectedCell.mangroves ? (
        <div className="flex flex-col items-center justify-center py-8 px-4 text-center bg-amber-50/50 border border-amber-100 rounded-lg">
          <div className="bg-amber-100 p-2 rounded-full mb-3">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
          </div>
          <p className="text-sm font-medium text-gray-700 mb-1">
            No mangrove habitat recorded
          </p>
          <p className="text-xs text-gray-500 max-w-[220px]">
            Statistical comparisons are only available for mangrove locations.
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Distributions By Indicator
            </h3>
            <p className="text-xs text-gray-500 leading-relaxed">
              These indicators are shown because they help distinguish this
              typology from other coastal wetland typologies.
            </p>
            <GroupedViolinPlot
              distributions={distributions}
              isLoading={isLoading}
              selectedCellId={selectedCell?.id ?? null}
              statisticalSummaries={statisticalSummaries}
            />
          </div>

          {selectedCell && (
            <div className="text-xs text-gray-400 italic pt-2 border-t border-gray-50">
              Analyzing data for {isBundle ? 'tile' : 'cell'}: {selectedCell.id}
            </div>
          )}
        </>
      )}
    </div>
  );
}
