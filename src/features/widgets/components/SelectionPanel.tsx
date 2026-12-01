import type { RichGridCell } from '@/data/types/grid.types';
import { formatCoordinate } from '@/utils/coordinates';
import { Info, MapPin } from 'lucide-react';
import {
  getCellProfileId,
  getProfile,
  type ProfileScheme,
} from '@/data/scheme';

interface SelectionPanelProps {
  selectedCell: RichGridCell | null;
  scheme: ProfileScheme | null;
  currentScale: number;
}

export function SelectionPanel({
  selectedCell,
  scheme,
  currentScale,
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
  const clusterId = getCellProfileId(selectedCell, currentScale) || 0;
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
        <p className="text-sm text-gray-600">{coordinatesFormatted}</p>
      </div>

      {/* ID + Typology Pills */}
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
    </div>
  );
}
