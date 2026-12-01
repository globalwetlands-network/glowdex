/**
 * One profile (cluster) of a typology scale: what the legend, side panel and
 * map colouring show for a cluster id. Legacy typologies and bundle condition
 * profiles share this shape.
 */
export interface Profile {
  id: number;
  /** Short display label, e.g. `Typology 3` or `Profile 3`. */
  label: string;
  /** Descriptive name, or null when the scheme has none (legacy 18 scale). */
  name: string | null;
  shortDescription: string | null;
  description: string | null;
  /** Indicator keys that characterise the profile (bundle scheme only). */
  drivingIndicators: string[];
  /** `#RRGGBB` swatch colour. */
  color: string;
  /** Map fill colour (`color` at the map's fill opacity). */
  fillColor: string;
}

/**
 * The typology scheme of the active dataset, keyed by the manifest's
 * `scales[]`. Built from `profiles.csv` when the manifest has a
 * `context_path` (`bundle`), otherwise from the legacy definitions.
 */
export interface ProfileScheme {
  source: 'legacy' | 'bundle';
  /** Display term, e.g. `Typology` or `Profile`. */
  term: string;
  /** Plural display term, e.g. `Typologies` or `Profiles`. */
  termPlural: string;
  /** Cluster-count scales in manifest order; `scales[0]` is the default. */
  scales: number[];
  /** scale → profile id → profile. */
  profiles: Record<number, Record<number, Profile>>;
  /** Where unnamed profiles are described (legacy: Sievers et al. 2021). */
  citation: { label: string; reference: string; url: string } | null;
  /** Footnote under the legend, if any. */
  legendNote: string | null;
}
