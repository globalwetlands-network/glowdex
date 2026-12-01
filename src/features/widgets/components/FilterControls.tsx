import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { FilterState } from '../types/filter.types';
import {
  getScaleProfiles,
  resolveActiveScale,
  type ProfileScheme,
} from '@/data/scheme';
import { TypologyLegend } from '@/components/TypologyLegend';
import { TypologyExplainer } from './TypologyExplainer';

interface FilterControlsProps {
  filterState: FilterState;
  onFilterChange: (newState: FilterState) => void;
  scheme: ProfileScheme;
  activeClusterId?: number;
}

export function FilterControls({
  filterState,
  onFilterChange,
  scheme,
  activeClusterId,
}: FilterControlsProps) {
  const [explainerOpen, setExplainerOpen] = useState(false);

  const activeScale = resolveActiveScale(scheme, filterState.typologyScale);
  const plural = scheme.termPlural.toLowerCase();
  const showToggle = scheme.scales.length > 1;
  const showGuide = getScaleProfiles(scheme, activeScale).some(
    (profile) => profile.name,
  );

  const setScale = (scale: number) => {
    if (scale === activeScale) return;
    onFilterChange({
      ...filterState,
      typologyScale: scale,
    });
  };

  return (
    <div className="bg-white p-4 rounded-lg shadow-sm space-y-6">
      {/* Typology Scale Switch — only when the dataset publishes more than one scale */}
      <div className="space-y-3">
        {showToggle && (
          <>
            <label
              className="text-xs font-semibold text-gray-400 uppercase tracking-wider cursor-help"
              title={
                scheme.scales.length === 2
                  ? `Switch between ${scheme.scales[0]} broad ${plural} or ${scheme.scales[1]} detailed classifications`
                  : `Switch between ${scheme.scales.join(', ')} ${plural}`
              }
            >
              {`${scheme.term} Scale`}
            </label>
            <div className="flex bg-gray-100 p-1 rounded-md">
              {scheme.scales.map((scale, index) => (
                <button
                  key={scale}
                  onClick={() => setScale(scale)}
                  title={`View ${scale} ${index === 0 ? 'broad' : 'detailed'} habitat ${plural}`}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                    activeScale === scale
                      ? 'bg-white shadow text-gray-900'
                      : 'text-gray-500 hover:text-gray-900 hover:bg-gray-200/50'
                  }`}
                >
                  {`${scale} ${scheme.termPlural}`}
                </button>
              ))}
            </div>
          </>
        )}

        {/* What are typologies? collapsible */}
        <div className="border border-gray-100 rounded-md overflow-hidden">
          <button
            type="button"
            aria-expanded={explainerOpen}
            aria-controls="typology-explainer"
            onClick={() => setExplainerOpen(!explainerOpen)}
            className="flex items-center justify-between w-full px-3 py-2 text-xs font-medium text-[#0f6e56] hover:bg-gray-50 transition-colors cursor-pointer"
          >
            {`What are ${plural}?`}
            {explainerOpen ? (
              <ChevronUp size={12} className="shrink-0" />
            ) : (
              <ChevronDown size={12} className="shrink-0" />
            )}
          </button>

          {explainerOpen && (
            <div
              id="typology-explainer"
              className="px-3 pb-3 space-y-4 text-xs text-gray-600 leading-relaxed border-t border-gray-100"
            >
              <TypologyExplainer scheme={scheme} />
            </div>
          )}
        </div>
      </div>

      {/* Guide — only for a scale with named profiles; the legacy 18 scale has none */}
      {showGuide && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            {`${scheme.term} Guide`}
          </p>
          <TypologyLegend
            scheme={scheme}
            currentScale={activeScale}
            activeClusterId={activeClusterId}
          />
        </div>
      )}
    </div>
  );
}
