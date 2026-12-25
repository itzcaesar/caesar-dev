/*
 * Vendored from ascii.rest (https://github.com/bas3line/ascii), MIT License.
 * See ./LICENSE for full license text.
 */

export type Options = Record<string, unknown>;

export interface Meta<O extends Options = Options> {
  /** Lowercase display name: "night coast". */
  name: string;
  category: 'scenes';
  /** One lowercase line, at most 72 characters, saying what you see. */
  note: string;
  /** Frame size in cells: every frame is exactly `rows` lines of `cols` characters. */
  cols: number;
  rows: number;
  /** Frames a second; 0 for a still. */
  fps: number;
  /** Defaults for every option the default function takes. */
  options?: O;
  /** True if the picture depends on the real time or date. */
  clock?: boolean;
  /** Up to 64 colours as #rrggbb, indexed by `env.color`; such a piece draws on a canvas. */
  palette?: readonly string[];
  /** The colour behind a coloured piece. */
  ground?: string;
  /** Cell height in cell widths on a canvas: 2, the shape of a character, by default; 1 is square. */
  cell?: 1 | 2;
  /** For a piece that repeats exactly: its period in seconds. */
  loop?: number;
  /** The moment to show when it can't move, for a reader who prefers reduced motion: 0 by default. */
  still?: number;
}

export interface Env {
  /** True when the text is dark on a light ground, so shaded pieces can flip their ramp. */
  paper?: boolean;
  /** One palette index a cell, row by row, written by the frame. */
  color?: Uint8Array;
}

/** The picture at `t` seconds of play time. */
export type Frame = (t: number, env?: Env) => string;

/** A scene module exported from ./pieces/<slug>.ts. */
export interface ScenePiece<O extends Options = Options> {
  meta: Meta<O>;
  default(options?: Partial<O>): Frame;
}
