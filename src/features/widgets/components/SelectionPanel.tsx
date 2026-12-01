import type { BundleCellContext } from '@/api/types';
import type { RichGridCell } from '@/data/types/grid.types';
import { formatCoordinate } from '@/utils/coordinates';
import { Info, MapPin } from 'lucide-react';
import {
  getCellProfileId,
  getProfile,
  type Profile,
  type ProfileScheme,
} from '@/data/scheme';
import {
  CONFIDENCE_SETTINGS,
  formatConfidence,
} from '@/features/widgets/config/confidence.config';

interface SelectionPanelProps {
  selectedCell: RichGridCell | null;
  scheme: ProfileScheme | null;
  currentScale: number;
  /** Bundle datasets only: the cell's profile and confidence from `/statistics`. */
  bundleCell?: BundleCellContext | null;
}

export function SelectionPanel({
  selectedCell,
  scheme,
  currentScale,
  bundleCell,
}: SelectionPanelProps) {
  if (!selectedCell) {
    return (
      <div className="bg-gray-50 p-6 rounded-lg shadow-inner border border-gray-100 text-center h-48 flex flex-col justify-center items-center text-gray-500">
        <div className="bg-white p-3 rounded-full mb-3 shadow-sm border border-gray-100 hover:scale-105 transition-transform">
          <MapPin className="w-6 h-6 text-gray-400" />
        </div>
        <p className="text-sm font-semibold text-gray-700">
          No location selected
        </p>
        <p className="text-xs mt-2 opacity-80 max-w-[200px]">
          Select a colored tile on the map to get started.
        </p>
      </div>
    );
  }

  const { id, country, lat, lng } = selectedCell;
  const isBundle = scheme?.source === 'bundle';
  // Ignore a response for a different cell (e.g. mid-switch).
  const cellContext = bundleCell?.cellId === id ? bundleCell : null;
  const clusterId =
    (isBundle ? cellContext?.profileId : undefined) ??
    (getCellProfileId(selectedCell, currentScale) || 0);
  const profile = getProfile(scheme, currentScale, clusterId);
  const typologyColor = profile?.color;
  const term = scheme?.term ?? 'Typology';
  // Unnamed profiles (legacy 18) point to the source for descriptions.
  const citation = profile?.name ? null : scheme?.citation;

  // Format coordinates
  // Use centerCoords if available (from GeoJSON bbox), otherwise fallback to lat/lng
  const centerCoords = (
    selectedCell as RichGridCell & {
      centerCoords?: { latitude: number; longitude: number };
    }
  ).centerCoords;
  const coords = centerCoords || { latitude: lat || 0, longitude: lng || 0 };
  const coordinatesFormatted = formatCoordinate(coords);

  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100 space-y-4">
      {/* Selected cell heading */}
      <div className="space-y-0.5">
        <div className="flex items-center gap-1 group/cell-help relative">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Selected tile
          </p>
          <button
            type="button"
            aria-label="What is a tile"
            aria-describedby={`cell-help-tooltip-${id}`}
            className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/50 rounded cursor-help"
          >
            <Info className="w-3 h-3 text-gray-400 cursor-help shrink-0" />
          </button>
          <div
            id={`cell-help-tooltip-${id}`}
            role="tooltip"
            className="absolute left-1/2 -translate-x-1/2 top-full mt-1 z-50 w-56 p-2 bg-gray-900 text-white text-[10px] leading-relaxed rounded shadow-lg opacity-0 group-hover/cell-help:opacity-100 group-focus-within/cell-help:opacity-100 pointer-events-none transition-opacity whitespace-normal"
          >
            This panel summarises available biodiversity, habitat and
            organisation information associated with the selected tile.
          </div>
        </div>
        <h3 className="text-xl font-bold text-gray-900">
          {country || 'Unknown Country'}
        </h3>
      </div>

      {/* Coordinates */}
      <div>
        <p className="text-sm text-gray-600">
          {coordinatesFormatted}
          {isBundle && ` · Tile ID ${id}`}
        </p>
      </div>

      {isBundle ? (
        <BundleProfileLine
          profile={profile}
          profileId={clusterId}
          term={term}
          cellContext={cellContext}
          scheme={scheme}
          currentScale={currentScale}
        />
      ) : (
        /* ID + Typology Pills */
        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-1">
            <span className="text-xs font-medium text-gray-500">Tile ID</span>
            <span className="inline-block px-2.5 py-0.5 rounded-md bg-gray-100 text-gray-900 text-xs font-semibold border border-gray-200">
              {id}
            </span>
          </div>
          <div className="relative flex items-center space-x-1 group/typology-tip">
            <span className="text-xs font-medium text-gray-500">{term}</span>
            <span
              tabIndex={0}
              aria-describedby="typology-pill-tooltip"
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-gray-100 text-gray-900 text-xs font-semibold border border-gray-200 cursor-help"
            >
              {typologyColor && (
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0 border border-black/10"
                  style={{ backgroundColor: typologyColor }}
                />
              )}
              {clusterId}
            </span>
            <div
              id="typology-pill-tooltip"
              role="tooltip"
              className="absolute left-0 top-full mt-1 z-50 w-64 p-2 bg-gray-900 text-white text-[10px] leading-relaxed rounded shadow-lg opacity-0 group-hover/typology-tip:opacity-100 group-focus-within/typology-tip:opacity-100 pointer-events-none transition-opacity whitespace-normal"
            >
              {profile?.name ? (
                <>
                  <p className="font-semibold">
                    {`${term} `}
                    {clusterId} — {profile.name}
                  </p>
                  <p className="mt-0.5 text-white/80">
                    {profile.description ?? profile.shortDescription}
                  </p>
                </>
              ) : (
                <p>
                  {`${term} `}
                  {clusterId}
                  {citation && ` — see ${citation.label} for full descriptions`}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface BundleProfileLineProps {
  profile: Profile | undefined;
  profileId: number;
  term: string;
  cellContext: BundleCellContext | null;
  scheme: ProfileScheme | null;
  currentScale: number;
}

/**
 * Bundle header line (GLO-240): profile chip, confidence with its band label,
 * and the next closest profile. Confidence and next closest wait for
 * `/statistics`; the chip falls back to the cell's cluster until then.
 */
function BundleProfileLine({
  profile,
  profileId,
  term,
  cellContext,
  scheme,
  currentScale,
}: BundleProfileLineProps) {
  const confidence = cellContext
    ? formatConfidence(cellContext.confidence.finalConfidencePct)
    : null;
  const alternative = cellContext
    ? getProfile(scheme, currentScale, cellContext.alternativeProfileId)
    : undefined;
  const profileName = profile?.name ?? profile?.label;
  const alternativeName = alternative?.name ?? alternative?.label;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {profile && (
        <div className="relative group/typology-tip">
          <span
            tabIndex={0}
            aria-describedby="typology-pill-tooltip"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gray-100 text-gray-900 text-sm font-semibold cursor-help"
          >
            <span
              className="w-2.5 h-2.5 rounded-sm shrink-0 border border-black/10"
              style={{ backgroundColor: profile.color }}
            />
            {profileName}
          </span>
          <div
            id="typology-pill-tooltip"
            role="tooltip"
            className="absolute left-0 top-full mt-1 z-50 w-64 p-2 bg-gray-900 text-white text-[10px] leading-relaxed rounded shadow-lg opacity-0 group-hover/typology-tip:opacity-100 group-focus-within/typology-tip:opacity-100 pointer-events-none transition-opacity whitespace-normal"
          >
            <p className="font-semibold">
              {`${term} ${profileId}`}
              {profile.name && ` — ${profile.name}`}
            </p>
            {(profile.description ?? profile.shortDescription) && (
              <p className="mt-0.5 text-white/80">
                {profile.description ?? profile.shortDescription}
              </p>
            )}
          </div>
        </div>
      )}
      {confidence && (
        <span
          className={`text-sm font-semibold ${CONFIDENCE_SETTINGS.textClass[confidence.band]}`}
        >
          {`${confidence.pct}% — ${confidence.band} confidence`}
        </span>
      )}
      {alternativeName && (
        <span className="text-xs text-gray-500">
          {`Next closest: ${alternativeName}`}
        </span>
      )}
    </div>
  );
}
