/*
 * Curated non-sponsor scenes from ascii.rest (https://github.com/bas3line/ascii), MIT License.
 * Each chunk lazy-loads on demand as the backdrop cycles.
 */
import type { ScenePiece } from './types';

export interface SceneEntry {
  slug: string;
  name: string;
  load: () => Promise<ScenePiece>;
}

/** Five high-contrast, minimal monochrome scenes suited to a dark/light editorial portfolio. */
export const ASCII_SCENES: readonly SceneEntry[] = [
  { slug: 'night-coast', name: 'night coast', load: () => import('./pieces/night-coast') },
  { slug: 'tokyo-rain', name: 'tokyo rain', load: () => import('./pieces/tokyo-rain') },
  { slug: 'aurora-fjord', name: 'aurora fjord', load: () => import('./pieces/aurora-fjord') },
  { slug: 'desert-night', name: 'desert night', load: () => import('./pieces/desert-night') },
  { slug: 'snow-train', name: 'snow train', load: () => import('./pieces/snow-train') },
];

export type { Frame, Meta, ScenePiece } from './types';
