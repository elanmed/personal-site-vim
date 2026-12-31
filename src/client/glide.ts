import type { ScreenCursor } from "#src/client/cursor.ts";
import {
  gutterWidth,
  type Point,
  type ScreenGeometry,
} from "#src/client/geometry.ts";
import type { Visitor } from "#src/client/visitor.ts";

const GLIDE_MAX_MS = 120;
const GLIDE_MS_PER_CELL = 4;

function glideDistance(from: ScreenCursor, to: ScreenCursor): number {
  return Math.max(
    Math.abs(to.screenRow - from.screenRow),
    Math.abs(to.screenCol - from.screenCol),
  );
}

export function glideDuration(from: ScreenCursor, to: ScreenCursor): number {
  return Math.min(GLIDE_MAX_MS, GLIDE_MS_PER_CELL * glideDistance(from, to));
}

export function glideOffset(
  screenCursor: ScreenCursor,
  options: { geometry: ScreenGeometry },
): Point {
  const { cellW, cellH, gutterCols } = options.geometry;

  return {
    x: gutterWidth(cellW, gutterCols) + screenCursor.screenCol * cellW,
    y: screenCursor.screenRow * cellH,
  };
}

export function glideTransform(offset: Point): string {
  return `translate(${String(offset.x)}px, ${String(offset.y)}px)`;
}

export function shouldGlide(options: {
  visitor: Visitor;
  reducedMotion: boolean;
}): boolean {
  if (options.reducedMotion) return false;

  return options.visitor.isKeyDriven();
}
