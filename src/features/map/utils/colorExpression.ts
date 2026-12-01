import type { ProfileScheme } from '@/data/scheme';

export type MapboxExpression = unknown[];

/**
 * Creates a Mapbox match expression for profile colors
 * Maps cluster IDs at the given scale to their fill colors
 */
export function createColorExpression(
  profileScheme: ProfileScheme,
  typologyScale: number,
): MapboxExpression {
  const scale = profileScheme.profiles[typologyScale] ?? {};
  const matchExpression: MapboxExpression = ['match', ['get', 'cluster']];

  Object.values(scale).forEach((cluster) => {
    matchExpression.push(cluster.id);
    matchExpression.push(cluster.fillColor);
  });

  matchExpression.push('rgba(0,0,0,0)'); // Default transparent

  return matchExpression;
}
