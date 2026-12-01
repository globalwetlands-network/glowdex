import { Habitat } from '@/types/enums/habitat.enum';
import { useEffect, useRef } from 'react';
import { usePostHog } from 'posthog-js/react';
import type { FilterState } from '@/features/widgets/types/filter.types';

/**
 * Hook to capture analytics events when the user changes map filters.
 *
 * Tracks changes to habitats, typology scale, and quantile settings,
 * and sends a 'filter_changed' event to PostHog.
 *
 * @param filterState - The current state of all user-configurable filters.
 * @param activeScale - The typology scale on show (the user's pick or the dataset default).
 */
export const useFilterAnalytics = (
  filterState: FilterState,
  activeScale: number,
) => {
  const posthog = usePostHog();
  const initialised = useRef(false);
  // Reported, not a trigger: the default scale resolving when data loads is not a user action.
  const activeScaleRef = useRef(activeScale);
  useEffect(() => {
    activeScaleRef.current = activeScale;
  }, [activeScale]);

  // Depend on individual primitive values (or joined strings) to avoid deep object checking
  // and accidental refire loops
  const habitatsKey = Object.entries(filterState.habitats)
    .filter(([, isSelected]) => isSelected)
    .map(([habitat]) => habitat)
    .sort()
    .join(',');
  const typologyScale = filterState.typologyScale;
  const quantile = filterState.quantile;

  useEffect(() => {
    // Reconstruct the habitats object specifically for analytics tracking
    // This allows us to track the correct values without needing to depend on
    // the potentially new object reference `filterState.habitats` on each render.
    const habitatsList = habitatsKey ? habitatsKey.split(',') : [];
    const habitatsState = {
      [Habitat.MANGROVES]: habitatsList.includes(Habitat.MANGROVES),
      [Habitat.SALTMARSH]: habitatsList.includes(Habitat.SALTMARSH),
      [Habitat.SEAGRASS]: habitatsList.includes(Habitat.SEAGRASS),
    };

    // Skip the first effect execution — default filter state on mount is not a user action
    if (!initialised.current) {
      initialised.current = true;
      return;
    }

    // Debounce the analytics event to prevent spamming when dragging sliders
    const timeoutId = setTimeout(() => {
      try {
        posthog?.capture('filter_changed', {
          habitats: habitatsState,
          // Same `scale<N>` values as before the scale became a number.
          typologyScale: `scale${activeScaleRef.current}`,
          quantile,
        });
      } catch (error) {
        console.error('Failed to capture filter_changed event:', error);
      }
    }, 800);

    return () => clearTimeout(timeoutId);
  }, [habitatsKey, typologyScale, quantile, posthog]);
};
