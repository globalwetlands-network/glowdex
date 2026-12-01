import { memo } from 'react';
import { getCellProfileId } from '@/data/scheme';
import type { RichGridCell } from '@/data/types/grid.types';

interface MapTooltipProps {
  x: number;
  y: number;
  cell: RichGridCell | undefined;
  typologyScale: number;
  /** Profile term of the dataset's scheme, e.g. `Typology`. */
  term?: string;
}

function MapTooltip({
  x,
  y,
  cell,
  typologyScale,
  term = 'Typology',
}: MapTooltipProps) {
  if (!cell) return null;

  const clusterId = getCellProfileId(cell, typologyScale);
  const label = term;

  return (
    <div
      className="absolute z-10 p-2 bg-white rounded shadow-lg pointer-events-none transform -translate-x-1/2 -translate-y-full mt-[-10px] text-sm border border-gray-200"
      style={{ left: x, top: y }}
    >
      <div className="font-bold text-gray-900">Tile ID: {cell.id}</div>
      <div className="text-gray-600">{cell.country}</div>
      {clusterId !== undefined && (
        <div className="text-xs text-gray-500 mt-1">
          {label}:{' '}
          <span className="font-medium text-gray-700">{clusterId}</span>
        </div>
      )}
    </div>
  );
}

export default memo(MapTooltip);
