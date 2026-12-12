import type { GalleryRow } from "./layout.ts";

export type DecodeWindow = {
  start: number;
  end: number;
  focusStart: number;
  focusEnd: number;
};

function rowStartIndex(row: GalleryRow | undefined): number {
  return row?.tiles[0]?.index ?? 0;
}

function rowEndIndex(row: GalleryRow | undefined, fallback: number): number {
  const tiles = row?.tiles;
  if (!tiles || tiles.length === 0) {
    return fallback;
  }
  return tiles[tiles.length - 1].index + 1;
}

export function decodeWindow(
  rows: GalleryRow[],
  scrollTop: number,
  viewportHeight: number,
): DecodeWindow {
  if (rows.length === 0 || viewportHeight < 1) {
    return { start: 0, end: 0, focusStart: 0, focusEnd: 0 };
  }
  const viewTop = Math.max(0, scrollTop);
  const viewBottom = viewTop + viewportHeight;
  let start = Number.POSITIVE_INFINITY;
  let end = 0;
  let focusStart = 0;
  let focusEnd = 0;
  let focused = false;
  for (const row of rows) {
    if (row.top + row.height <= viewTop || row.top >= viewBottom) {
      continue;
    }
    const rowStart = rowStartIndex(row);
    const rowEnd = rowEndIndex(row, rowStart);
    start = Math.min(start, rowStart);
    end = Math.max(end, rowEnd);
    if (!focused && row.top >= viewTop - 0.5 && row.top + row.height <= viewBottom + 0.5) {
      focusStart = rowStart;
      focusEnd = rowEnd;
      focused = true;
    }
  }
  if (!Number.isFinite(start)) {
    return { start: 0, end: 0, focusStart: 0, focusEnd: 0 };
  }
  if (!focused) {
    focusStart = start;
    focusEnd = end;
  }
  return { start, end, focusStart, focusEnd };
}
