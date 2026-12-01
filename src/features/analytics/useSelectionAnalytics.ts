import { Habitat } from '@/types/enums/habitat.enum';
import { useEffect } from 'react';
import { usePostHog } from 'posthog-js/react';
import type { EnrichedGridCell } from '@/app/types/app.types';

/**
 * Hook to capture analytics events when a grid cell is selected.
 *
 * Tracks the selected cell's properties, including related habitats and typologies,
 * and sends a 'grid_cell_selected' event to PostHog.
 *
 * @param selectedCell - The currently selected, enriched grid cell, or null if no cell is selected.
 */
export const useSelectionAnalytics = (
  selectedCell: EnrichedGridCell | null,
) => {
  const posthog = usePostHog();

  useEffect(() => {
    if (!selectedCell) return;

    const habitats = [];
    if (selectedCell.mangroves) habitats.push(Habitat.MANGROVES);
    if (selectedCell.saltmarsh) habitats.push(Habitat.SALTMARSH);
    if (selectedCell.seagrass) habitats.push(Habitat.SEAGRASS);

    try {
      posthog?.capture('grid_cell_selected', {
        cell_id: String(selectedCell.id),
        country: selectedCell.country,
        habitats: habitats,
        has_mangrove: selectedCell.mangroves,
        // One `typology_<N>` property per published scale (typology_5, typology_18 on the legacy dataset).
        ...Object.fromEntries(
          Object.entries(selectedCell.clusters).map(([scale, id]) => [
            `typology_${scale}`,
            id,
          ]),
        ),
      });
    } catch (error) {
      console.error('Failed to capture grid_cell_selected event:', error);
    }
  }, [selectedCell, posthog]);
};
