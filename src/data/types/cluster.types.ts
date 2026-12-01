import { Habitat } from '@/types/enums/habitat.enum';
/**
 * One row of `all-clusters.csv`: `ID`, one `cluster_<N>` column per scale
 * (plus `hex_<N>` colours in legacy datasets), and `*_presence` flags unless
 * the dataset is mangrove-only.
 */
export interface ClusterRaw {
  ID: string;
  [column: string]: string | undefined;
}

export type HabitatPresence = {
  [Habitat.MANGROVES]: boolean;
  [Habitat.SALTMARSH]: boolean;
  [Habitat.SEAGRASS]: boolean;
};
