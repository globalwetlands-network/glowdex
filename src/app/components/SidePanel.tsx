import { useEffect } from 'react';
import { Filter, MapPin, BarChart2, Leaf } from 'lucide-react';
import { CrabIcon } from '@/components/icons/CrabIcon';

import { getCellProfileId, type ProfileScheme } from '@/data/scheme';
import type { FilterState } from '@/features/widgets/types/filter.types';
import type { EnrichedGridCell } from '../types/app.types';
import type {
  DistributionsByDimension,
  Indicator,
} from '@/features/widgets/types/indicator.types';
import type { ObservationPoint, SpeciesConfigResponse } from '@/api/species';
import type { PartnerResponse } from '@/api/partners';
import type { LocalSite } from '@/data/types/local-wetlands.types';
import type { BundleCellContext, LocalSiteContext } from '@/api/types';

import { FilterControls } from '@/features/widgets/components/FilterControls';
import { SelectionPanel } from '@/features/widgets/components/SelectionPanel';
import {
  DownloadSummaryButton,
  type SummaryBundleContext,
} from '@/features/widgets/components/DownloadSummaryButton';
import { useContextSettings } from '@/data/hooks/useContextSettings';
import { CollapsibleSection } from './CollapsibleSection';
import { AnalysisAssistantWidget } from './AnalysisAssistantWidget';
import { GlobalWetlandsAnalysisWidget } from './GlobalWetlandsAnalysisWidget';
import { LocalAnimalPanel } from '@/features/localPanel';
import { BiodiversityPanel } from './BiodiversityPanel';
import { GlobalEmptyStateGuide } from './GlobalEmptyStateGuide';
import { markTileGuideSeen } from './tileGuideSeen';
import { useAnalysisScroll } from '../hooks/useAnalysisScroll';
import type { AIStatisticalIndicatorSummary } from '@/api';
import type { EntryMode } from '../hooks/useEntryMode';

interface SidePanelProps {
  /**
   * Workflow mode (GLO-207). Gates the Analysis tab: Global shows the cell
   * cards; Local shows only the local wetlands widget and a site-scoped
   * assistant. Both tabs exist in both modes.
   */
  mode: EntryMode;
  filterState: FilterState;
  onFilterChange: (state: FilterState) => void;
  selectedCell: EnrichedGridCell | null;
  onClearSelection: () => void;
  profileScheme: ProfileScheme | null;
  /** Typology scale on show: the user's pick or the dataset default. */
  activeScale: number;
  distributions: DistributionsByDimension;
  statisticalSummaries?: AIStatisticalIndicatorSummary[];
  /** Bundle datasets only: the cell's profile and confidence (GLO-240). */
  bundleCell?: BundleCellContext | null;
  /** The dataset's indicators; for a bundle, `indicators.csv` (GLO-241). */
  indicators?: Indicator[];
  /** The served dataset version, for the summary download (GLO-249). */
  datasetVersion?: string | null;
  isLoading: boolean;
  visibleCellCount: number;
  onSpeciesLayerToggle: (
    speciesId: string,
    observations: ObservationPoint[],
    enabled: boolean,
  ) => void;
  onPartnerLayerToggle: (enabled: boolean) => void;
  partnerLayerEnabled: boolean;
  onMangroveLayerToggle: (enabled: boolean) => void;
  mangroveLayerEnabled: boolean;
  onSpeciesSelect?: (center: { lng: number; lat: number }) => void;
  activeTab: 'analysis' | 'biodiversity';
  onTabChange: (tab: 'analysis' | 'biodiversity') => void;
  clickedPartnerId: string | null;
  localSites: LocalSite[];
  selectedSiteId: string | null;
  onSiteSelect: (siteId: string) => void;
  /** Clears the selected site (Local panel, when the user changes country). */
  onSiteClear: () => void;
  localSiteLayerEnabled: boolean;
  onLocalSiteLayerToggle: (enabled: boolean) => void;
  onViewLocalData: (siteId: string) => void;
  localSiteContext: LocalSiteContext | null;
  isLocalContextPending: boolean;
  speciesConfig: SpeciesConfigResponse[];
  partners: PartnerResponse[];
  scrollToLocalDataSignal?: number;
  scrollToPartnerSignal?: number;
  scrollToTopSignal?: number;
  showAnalysisBadge?: boolean;
  /** True when frontend/backend dataset versions disagree; degrades the assistant. */
  dataSkewed?: boolean;
}

/**
 * Side panel containing filters, selection info, and analysis widgets
 * Responsive: Full-screen on mobile (via tabs), fixed sidebar on desktop
 */
export function SidePanel({
  mode,
  filterState,
  onFilterChange,
  selectedCell,
  onClearSelection,
  profileScheme,
  activeScale,
  distributions,
  statisticalSummaries,
  bundleCell,
  indicators = [],
  datasetVersion = null,
  isLoading,
  visibleCellCount,
  onSpeciesLayerToggle,
  onPartnerLayerToggle,
  partnerLayerEnabled,
  onMangroveLayerToggle,
  mangroveLayerEnabled,
  onSpeciesSelect,
  activeTab,
  onTabChange,
  clickedPartnerId,
  localSites,
  selectedSiteId,
  onSiteSelect,
  onSiteClear,
  localSiteLayerEnabled,
  onLocalSiteLayerToggle,
  onViewLocalData,
  localSiteContext,
  isLocalContextPending,
  speciesConfig,
  partners,
  scrollToLocalDataSignal,
  scrollToPartnerSignal,
  scrollToTopSignal,
  showAnalysisBadge,
  dataSkewed,
}: SidePanelProps) {
  const isLocal = mode === 'local';
  // Old and new model never mix (GLO-241): a dataset with a context bundle
  // gets the bundle's chat footer and statistical detail, nothing legacy.
  const isBundle = profileScheme?.source === 'bundle';
  const chatBundle = isBundle
    ? { cell: bundleCell ?? null, indicators }
    : undefined;
  const contextSettings = useContextSettings(isBundle);
  // Only for the selected tile (`bundleCell` can still be the previous one's
  // while the new tile's statistics load), and only once the bundle's own
  // settings have loaded, so the summary never falls back to defaults.
  const summaryBundle: SummaryBundleContext | undefined =
    isBundle &&
    bundleCell &&
    bundleCell.cellId === selectedCell?.id &&
    contextSettings.tokens !== null
      ? {
          cell: bundleCell,
          indicators,
          tokens: contextSettings.tokens,
          minGroupSize: contextSettings.minGroupSize,
          datasetVersion,
        }
      : undefined;
  const { containerRef: analysisPanelRef, localDataRef } = useAnalysisScroll(
    scrollToTopSignal,
    scrollToLocalDataSignal,
  );

  // The first real tile selection switches the Global empty state guide
  // from the looping demo to static steps on later visits.
  useEffect(() => {
    if (selectedCell) markTileGuideSeen();
  }, [selectedCell]);

  useEffect(() => {
    if (activeTab === 'analysis') {
      window.dispatchEvent(new Event('resize'));
    }
  }, [activeTab]);

  return (
    <div className="bg-white shadow-xl flex flex-col w-full h-full md:border-r md:border-gray-200">
      {/* Tab Strip */}
      <div className="hidden md:flex border-b border-gray-200 shrink-0">
        <button
          onClick={() => onTabChange('analysis')}
          className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm transition-colors cursor-pointer ${
            activeTab === 'analysis'
              ? 'text-[#0f6e56] border-b-2 border-[#0f6e56] font-medium'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          <BarChart2 size={16} />
          <span className="relative">
            Analysis
            {showAnalysisBadge && (
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-2 w-2 h-2 rounded-full bg-[#0f6e56] animate-pulse motion-reduce:animate-none"
              />
            )}
          </span>
        </button>
        <button
          onClick={() => onTabChange('biodiversity')}
          className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm transition-colors cursor-pointer ${
            activeTab === 'biodiversity'
              ? 'text-[#0f6e56] border-b-2 border-[#0f6e56] font-medium'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          <Leaf size={16} />
          Biodiversity
        </button>
      </div>

      {/* Tab Content */}
      <div
        ref={analysisPanelRef}
        className={
          activeTab === 'analysis'
            ? 'flex-1 overflow-y-auto p-4 space-y-4'
            : 'hidden'
        }
      >
        {isLocal ? (
          <>
            {/* Local mode: the local animal panel + site-scoped assistant
                only. No grid-cell cards, filters or tile prompt (GLO-207,
                GLO-221). */}
            <div ref={localDataRef}>
              <LocalAnimalPanel
                localSites={localSites}
                selectedSiteId={selectedSiteId}
                onSiteSelect={onSiteSelect}
                onSiteClear={onSiteClear}
              />
            </div>

            {(localSiteContext || isLocalContextPending) && (
              <div className="rounded-xl border border-gray-100 bg-white shadow-sm">
                <div className="p-4">
                  <CollapsibleSection
                    title="Assistant"
                    icon={CrabIcon}
                    defaultOpen={true}
                  >
                    <AnalysisAssistantWidget
                      mode="local"
                      selectedSiteId={
                        activeTab === 'analysis' ? selectedSiteId : null
                      }
                      localSiteContext={
                        activeTab === 'analysis' ? localSiteContext : null
                      }
                      isLocalContextPending={isLocalContextPending}
                    />
                  </CollapsibleSection>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            {!selectedCell && <GlobalEmptyStateGuide />}

            {/* Location card — only shown when a cell is selected */}
            {selectedCell && (
              <div className="rounded-xl border border-gray-100 bg-white shadow-sm">
                <div className="p-4">
                  <CollapsibleSection
                    title="Location"
                    icon={MapPin}
                    defaultOpen={true}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <button
                        onClick={onClearSelection}
                        className="text-xs font-medium text-[#0f6e56] hover:text-[#085041] transition-colors cursor-pointer"
                      >
                        Clear selection
                      </button>
                      {/* A bundle summary needs this tile's statistics, so the
                          button waits for them (GLO-249). */}
                      {(!isBundle || summaryBundle) && (
                        <DownloadSummaryButton
                          selectedCell={selectedCell}
                          scheme={profileScheme}
                          scale={activeScale}
                          statisticalSummaries={statisticalSummaries}
                          species={speciesConfig}
                          partners={partners}
                          bundle={summaryBundle}
                        />
                      )}
                    </div>
                    <SelectionPanel
                      selectedCell={selectedCell}
                      scheme={profileScheme}
                      currentScale={activeScale}
                      bundleCell={bundleCell}
                    />
                  </CollapsibleSection>
                </div>
              </div>
            )}

            {/* Filters + Global Wetlands Analysis — only shown when a cell is selected */}
            {selectedCell && (
              <div className="rounded-xl border border-gray-100 bg-gray-50 shadow-sm">
                <div className="p-4">
                  <CollapsibleSection
                    title="Filters"
                    icon={Filter}
                    defaultOpen={true}
                    childrenClassName="pt-2 block animate-in fade-in slide-in-from-top-1"
                  >
                    {profileScheme && (
                      <FilterControls
                        filterState={filterState}
                        onFilterChange={onFilterChange}
                        scheme={profileScheme}
                        activeClusterId={getCellProfileId(
                          selectedCell,
                          activeScale,
                        )}
                      />
                    )}
                  </CollapsibleSection>
                </div>
              </div>
            )}

            {selectedCell && (
              <div className="rounded-xl border border-gray-100 bg-white shadow-sm">
                <div className="p-4">
                  <CollapsibleSection
                    title="Global Wetlands Analysis"
                    icon={BarChart2}
                    defaultOpen={true}
                  >
                    <GlobalWetlandsAnalysisWidget
                      selectedCell={selectedCell}
                      distributions={distributions}
                      statisticalSummaries={statisticalSummaries}
                      isLoading={isLoading}
                      isBundle={isBundle}
                    />
                  </CollapsibleSection>
                </div>
              </div>
            )}

            {/* Assistant card — last, after the analysis it answers questions about */}
            {selectedCell && (
              <div className="rounded-xl border border-gray-100 bg-white shadow-sm">
                <div className="p-4">
                  <CollapsibleSection
                    title="Assistant"
                    icon={CrabIcon}
                    defaultOpen={true}
                  >
                    <AnalysisAssistantWidget
                      mode="global"
                      selectedCellId={
                        activeTab === 'analysis' ? selectedCell?.id : null
                      }
                      hasMangrove={selectedCell?.mangroves ?? false}
                      dataSkewed={dataSkewed}
                      bundle={chatBundle}
                    />
                  </CollapsibleSection>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <div
        className={
          activeTab === 'biodiversity' ? 'flex-1 overflow-y-auto' : 'hidden'
        }
      >
        <BiodiversityPanel
          mode={mode}
          selectedCell={selectedCell}
          onSpeciesLayerToggle={onSpeciesLayerToggle}
          onPartnerLayerToggle={onPartnerLayerToggle}
          partnerLayerEnabled={partnerLayerEnabled}
          onMangroveLayerToggle={onMangroveLayerToggle}
          mangroveLayerEnabled={mangroveLayerEnabled}
          localSiteLayerEnabled={localSiteLayerEnabled}
          onLocalSiteLayerToggle={onLocalSiteLayerToggle}
          onSpeciesSelect={onSpeciesSelect}
          clickedPartnerId={clickedPartnerId}
          localSites={localSites}
          onViewLocalData={onViewLocalData}
          scrollToPartnerSignal={scrollToPartnerSignal}
          suppressAutoFlyTo={!!selectedSiteId}
          scheme={profileScheme}
          currentScale={activeScale}
          onNavigateToAnalysis={() => onTabChange('analysis')}
        />
      </div>

      {/* Footer info — tile count is a Global-mode concept */}
      {!isLocal && (
        <div className="p-3 border-t border-gray-100 bg-gray-50 text-xs text-center text-gray-400 shrink-0">
          {visibleCellCount.toLocaleString()} Mangrove Tiles
        </div>
      )}
    </div>
  );
}
