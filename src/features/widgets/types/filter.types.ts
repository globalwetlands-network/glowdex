import { Habitat } from '@/types/enums/habitat.enum';
export interface FilterState {
  habitats: {
    [Habitat.MANGROVES]: boolean;
    [Habitat.SALTMARSH]: boolean;
    [Habitat.SEAGRASS]: boolean;
  };
  /** Scale the user picked, or null for the dataset's default (`scales[0]`). */
  typologyScale: number | null;
  quantile: number;
}

export const INITIAL_FILTER_STATE: FilterState = {
  habitats: {
    [Habitat.MANGROVES]: true,
    [Habitat.SALTMARSH]: false,
    [Habitat.SEAGRASS]: false,
  },
  typologyScale: null,
  // Default to median (0.5) — shows all cells relative
  // to the full distribution. Previously 0.25 (top quartile).
  quantile: 0.5,
};
