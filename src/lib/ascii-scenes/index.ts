/*
 * Non-sponsor scene registry from ascii.rest (https://github.com/bas3line/ascii), MIT License.
 *
 * Intentionally excludes the 9 sponsor/brand/company-mark scenes:
 * black-prism, salt-flat, edge-orbit, lava-wall, cloud-sea,
 * command-city, prism-city, green-storm, planet-scale.
 */
import type { ScenePiece } from './types';

export interface SceneEntry {
  slug: string;
  name: string;
  load: () => Promise<ScenePiece>;
}

/** Ordered for visual variety across consecutive cycles; each chunk lazy-loads on demand. */
export const ASCII_SCENES: readonly SceneEntry[] = [
  { slug: 'night-coast', name: 'night coast', load: () => import('./pieces/night-coast') },
  { slug: 'alpine-dawn', name: 'alpine dawn', load: () => import('./pieces/alpine-dawn') },
  { slug: 'tokyo-rain', name: 'tokyo rain', load: () => import('./pieces/tokyo-rain') },
  { slug: 'saturn-rise', name: 'saturn rise', load: () => import('./pieces/saturn-rise') },
  { slug: 'aurora-fjord', name: 'aurora fjord', load: () => import('./pieces/aurora-fjord') },
  { slug: 'misty-forest', name: 'misty forest', load: () => import('./pieces/misty-forest') },
  { slug: 'earthrise', name: 'earthrise', load: () => import('./pieces/earthrise') },
  { slug: 'volcano-night', name: 'volcano night', load: () => import('./pieces/volcano-night') },
  { slug: 'kyoto-dusk', name: 'kyoto dusk', load: () => import('./pieces/kyoto-dusk') },
  { slug: 'desert-night', name: 'desert night', load: () => import('./pieces/desert-night') },
  { slug: 'snow-train', name: 'snow train', load: () => import('./pieces/snow-train') },
  { slug: 'ocean-sunset', name: 'ocean sunset', load: () => import('./pieces/ocean-sunset') },
  { slug: 'lantern-lake', name: 'lantern lake', load: () => import('./pieces/lantern-lake') },
  { slug: 'deep-reef', name: 'deep reef', load: () => import('./pieces/deep-reef') },
  { slug: 'storm-plains', name: 'storm plains', load: () => import('./pieces/storm-plains') },
  { slug: 'taj-dawn', name: 'taj dawn', load: () => import('./pieces/taj-dawn') },
  { slug: 'night-highway', name: 'night highway', load: () => import('./pieces/night-highway') },
  { slug: 'jungle-falls', name: 'jungle falls', load: () => import('./pieces/jungle-falls') },
  { slug: 'amer-fort', name: 'amer fort', load: () => import('./pieces/amer-fort') },
  { slug: 'marine-drive', name: 'marine drive', load: () => import('./pieces/marine-drive') },
  { slug: 'jal-mahal', name: 'jal mahal', load: () => import('./pieces/jal-mahal') },
  { slug: 'varanasi-ghats', name: 'varanasi ghats', load: () => import('./pieces/varanasi-ghats') },
  { slug: 'lake-pichola', name: 'lake pichola', load: () => import('./pieces/lake-pichola') },
  { slug: 'kite-festival', name: 'kite festival', load: () => import('./pieces/kite-festival') },
  { slug: 'gangaur-ghat', name: 'gangaur ghat', load: () => import('./pieces/gangaur-ghat') },
  { slug: 'winter-night', name: 'winter night', load: () => import('./pieces/winter-night') },
];

export type { Frame, Meta, ScenePiece } from './types';
