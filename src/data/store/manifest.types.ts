/**
 * Shape of the canonical data store's root `manifest.json` (GLO-174), mirrored
 * from the backend's `DatasetManifest`. `path` is the only field a client needs
 * to locate the active bundle; the rest are for binding/display (GLO-177).
 */
export interface Manifest {
  dataset_version: string;
  /** Bundle prefix relative to the store root, e.g. `datasets/2026.09.0/`. */
  path: string;
  schema_version?: string;
  typology_scheme?: string;
  nclust?: number;
  /**
   * Typology cluster-count solutions the bundle publishes, e.g. `[5, 18]` for
   * the legacy dataset or `[7]` for the 7-profile one. The first entry is the
   * default scale; the scale toggle appears only when there is more than one.
   */
  scales?: number[];
  /** `mangrove` for a mangrove-only dataset (no presence columns in `all-clusters.csv`). */
  habitat_scope?: string;
  built?: string;
  context_version?: string;
  /**
   * Context bundle prefix relative to the store root, e.g.
   * `datasets/2026.12.0/ai-context/`. Present only on datasets that carry an
   * ai-context tree (`model/profiles.csv`, `model/indicators.csv`, ...); its
   * presence switches the frontend to the bundle profile scheme.
   */
  context_path?: string;
}
