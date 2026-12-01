import { useMemo } from 'react';
import type { FillLayerSpecification, LineLayerSpecification } from 'mapbox-gl';
import { Layer, Source } from 'react-map-gl';

import type { ProfileScheme } from '@/data/scheme';
import { createColorExpression } from '../utils/colorExpression';
import type { GridGeoJSON } from '@/data/types/geo.types';

interface GridLayerProps {
  geojson: GridGeoJSON;
  profileScheme: ProfileScheme;
  hoveredCellId: number | null;
  selectedCellId: number | null;
  typologyScale: number;
}

type MapboxExpression = unknown[];

/**
 * Creates a Mapbox filter expression for highlighted cells
 * Highlights both hovered and selected cells
 */
function createHighlightFilter(
  hoveredCellId: number | null,
  selectedCellId: number | null,
): MapboxExpression {
  const ids: number[] = [];
  if (hoveredCellId) ids.push(hoveredCellId);
  if (selectedCellId) ids.push(selectedCellId);

  if (ids.length === 0) {
    return ['==', 'ID', -1]; // Match nothing
  }

  return ['in', 'ID', ...ids];
}

/**
 * Renders grid cells as colored polygons on the map
 * Supports typology-based coloring and hover/selection highlighting
 */
export function GridLayer({
  geojson,
  profileScheme,
  hoveredCellId,
  selectedCellId,
  typologyScale,
}: GridLayerProps) {
  const fillPaint: FillLayerSpecification['paint'] = useMemo(() => {
    const colorExpression = createColorExpression(profileScheme, typologyScale);

    return {
      'fill-color': [
        'case',
        ['==', ['get', 'isFiltered'], true],
        colorExpression,
        'rgba(0,0,0,0)',
      ],
      'fill-outline-color': 'rgba(0,0,0,0.1)',
    } as FillLayerSpecification['paint'];
  }, [profileScheme, typologyScale]);

  const highlightPaint: LineLayerSpecification['paint'] = {
    'line-color': '#000000',
    'line-width': 2,
  };

  const highlightFilter = useMemo(
    () =>
      createHighlightFilter(
        hoveredCellId,
        selectedCellId,
      ) as LineLayerSpecification['filter'],
    [hoveredCellId, selectedCellId],
  );

  return (
    <Source id="grid-source" type="geojson" data={geojson}>
      {/* Main colored fill layer */}
      <Layer
        id="grid-fill"
        type="fill"
        paint={fillPaint}
        filter={['==', ['get', 'isFiltered'], true]}
        beforeId="waterway-label"
      />

      {/* Hover/Selection outline */}
      <Layer
        id="grid-highlight"
        type="line"
        paint={highlightPaint}
        filter={highlightFilter}
      />
    </Source>
  );
}
