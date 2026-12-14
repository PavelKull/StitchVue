import {
  ESTIMATED_ASPECT,
  trustedPrefixLength,
  type GalleryRow,
  type MasonryTile,
  type SegmentedLayout,
} from "./layout.ts";
import {
  committedKeepEnd,
  freezeUsedAspects,
  meanTrustedAspect,
  mosaicLayoutKey,
  sameAspects,
  thawPublishedKeepEnd,
} from "./layoutPublishShared.ts";

function columnMetrics(width: number, viewportHeight: number, rowsPerScreen: number): {
  columnCount: number;
  tileWidth: number;
} {
  const cell = Math.max(48, viewportHeight / Math.max(1, rowsPerScreen));
  const columnCount = Math.max(1, Math.floor(width / cell));
  return { columnCount, tileWidth: width / columnCount };
}

function shortestColumn(heights: ArrayLike<number>): number {
  let column = 0;
  for (let next = 1; next < heights.length; next += 1) {
    if (heights[next] < heights[column]) {
      column = next;
    }
  }
  return column;
}

function maxHeight(heights: ArrayLike<number>): number {
  let height = 0;
  for (let index = 0; index < heights.length; index += 1) {
    height = Math.max(height, heights[index]);
  }
  return height;
}

function estimateColumnCanvasHeight(
  heights: ArrayLike<number>,
  remaining: number,
  tileWidth: number,
  sampleAspect = ESTIMATED_ASPECT,
): number {
  const published = maxHeight(heights);
  if (remaining <= 0) {
    return published;
  }
  const aspect =
    Number.isFinite(sampleAspect) && sampleAspect > 0 ? sampleAspect : ESTIMATED_ASPECT;
  const tileHeight = Math.max(1, Math.round(tileWidth / aspect));
  let sum = 0;
  for (let index = 0; index < heights.length; index += 1) {
    sum += heights[index];
  }
  const even = Math.ceil((sum + remaining * tileHeight) / Math.max(1, heights.length));
  return Math.max(published, even);
}

function appendColumnTile(
  columns: MasonryTile[][],
  heights: number[],
  rows: GalleryRow[],
  aspect: number,
  index: number,
  tileWidth: number,
): void {
  const column = shortestColumn(heights);
  const tileHeight = Math.max(1, Math.round(tileWidth / (aspect > 0 ? aspect : ESTIMATED_ASPECT)));
  const y = heights[column];
  const x = column * tileWidth;
  const tile: MasonryTile = { index, x, y, width: tileWidth, height: tileHeight };
  columns[column].push(tile);
  rows.push({
    top: y,
    height: tileHeight,
    tiles: [{ index, x, width: tileWidth }],
  });
  heights[column] += tileHeight;
}

export function placeColumns(
  aspects: number[],
  width: number,
  viewportHeight: number,
  rowsPerScreen: number,
  indexOffset: number,
): { rows: GalleryRow[]; columns: MasonryTile[][]; height: number; heights: number[] } {
  const { columnCount, tileWidth } = columnMetrics(width, viewportHeight, rowsPerScreen);
  const heights = Array.from({ length: columnCount }, () => 0);
  const columns: MasonryTile[][] = Array.from({ length: columnCount }, () => []);
  const rows: GalleryRow[] = [];
  for (let index = 0; index < aspects.length; index += 1) {
    appendColumnTile(columns, heights, rows, aspects[index], indexOffset + index, tileWidth);
  }
  return { rows, columns, height: maxHeight(heights), heights };
}

/**
 * Masonry columns from trusted sizes only. Each new file is assigned to the
 * current shortest column and then frozen. Published tiles are never passed
 * back through `placeColumns`.
 */
export function layoutColumnsPublished(
  slots: Array<number | null>,
  width: number,
  viewportHeight: number,
  rowsPerScreen: number,
  previous?: SegmentedLayout | null,
  listingComplete = true,
  fit = 0,
): SegmentedLayout {
  void listingComplete;
  const layoutKey = mosaicLayoutKey(width, viewportHeight, rowsPerScreen, fit);
  if (slots.length === 0 || width < 1 || viewportHeight < 1) {
    return { height: 0, segments: [], usedAspects: [], publishedEnd: 0, layoutKey, columnHeights: [] };
  }
  const { columnCount, tileWidth } = columnMetrics(width, viewportHeight, rowsPerScreen);
  const version =
    previous &&
    previous.layoutKey === layoutKey &&
    previous.columnHeights &&
    previous.columnHeights.length === columnCount &&
    (previous.publishedEnd ?? 0) <= slots.length &&
    ((previous.publishedEnd ?? 0) === 0 || previous.segments[0]?.columns)
      ? previous
      : null;
  const committedEnd = committedKeepEnd(version, slots.length);
  const keepEnd = thawPublishedKeepEnd(slots, version, committedEnd);
  const used = freezeUsedAspects(slots, version, keepEnd);
  const known = trustedPrefixLength(slots);
  if (
    version &&
    version.publishedEnd === committedEnd &&
    keepEnd === committedEnd &&
    keepEnd === known &&
    version.usedAspects.length === used.length &&
    sameAspects(version.usedAspects, used)
  ) {
    return version;
  }

  let columns: MasonryTile[][];
  let heights: number[];
  let rows: GalleryRow[];
  const columnSegment = version?.segments[0];
  const reuseColumns =
    keepEnd > 0 &&
    keepEnd === committedEnd &&
    columnSegment?.columns &&
    version?.columnHeights;
  if (reuseColumns && columnSegment.columns && version.columnHeights) {
    columns = columnSegment.columns.map((column) => column.slice());
    heights = version.columnHeights.slice();
    rows = columnSegment.template.slice();
  } else {
    columns = Array.from({ length: columnCount }, () => []);
    heights = Array.from({ length: columnCount }, () => 0);
    rows = [];
    for (let index = 0; index < keepEnd; index += 1) {
      appendColumnTile(columns, heights, rows, slots[index] as number, index, tileWidth);
    }
  }
  for (let index = keepEnd; index < known; index += 1) {
    appendColumnTile(columns, heights, rows, slots[index] as number, index, tileWidth);
  }

  const publishedEnd = known;
  const publishedHeight = maxHeight(heights);
  const height = estimateColumnCanvasHeight(
    heights,
    slots.length - known,
    tileWidth,
    meanTrustedAspect(slots, known),
  );
  const segment = {
    start: 0,
    end: publishedEnd,
    top: 0,
    height: publishedHeight,
    template: rows,
    stacked: false as const,
    columns,
  };
  if (publishedEnd === 0) {
    return { height, segments: [], usedAspects: used, publishedEnd: 0, layoutKey, columnHeights: heights };
  }
  return {
    height,
    segments: [segment],
    usedAspects: used,
    publishedEnd,
    layoutKey,
    columnHeights: heights,
  };
}
