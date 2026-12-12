import {
  ESTIMATED_ASPECT,
  ROW_PLAN_WINDOW,
  SEGMENT_SIZE,
  TILE_GAP,
  layoutGallery,
  trustedPrefixLength,
  type GalleryRow,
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

/**
 * Exclusive file index a mosaic row may be published up to.
 * Rows that still need unknown following aspects stay pending.
 * The short last row is committed only when the listing is complete.
 */
export function mosaicCommitEnd(slots: Array<number | null>, listingComplete = true): number {
  const K_MAX = ROW_PLAN_WINDOW;
  const known = trustedPrefixLength(slots);
  if (known === 0) {
    return 0;
  }
  if (known === slots.length && listingComplete) {
    return known;
  }
  if (known <= K_MAX) {
    return 0;
  }
  return known - K_MAX;
}

function lastTileIndex(row: GalleryRow): number {
  return row.tiles[row.tiles.length - 1]?.index ?? -1;
}

function takeRowsBefore(rows: GalleryRow[], commitEnd: number): GalleryRow[] {
  const taken: GalleryRow[] = [];
  for (const row of rows) {
    if (lastTileIndex(row) >= commitEnd) {
      break;
    }
    taken.push(row);
  }
  return taken;
}

function publishedEndOf(rows: GalleryRow[]): number {
  if (rows.length === 0) {
    return 0;
  }
  return lastTileIndex(rows[rows.length - 1]) + 1;
}

function estimateUniformTail(
  count: number,
  width: number,
  viewportHeight: number,
  rowsPerScreen: number,
  fit: number,
  sampleAspect = ESTIMATED_ASPECT,
): number {
  if (count <= 0) {
    return 0;
  }
  const aspect =
    Number.isFinite(sampleAspect) && sampleAspect > 0 ? sampleAspect : ESTIMATED_ASPECT;
  const span = Math.min(SEGMENT_SIZE, count);
  const sample = Array.from({ length: span }, () => aspect);
  const full = layoutGallery(sample, width, viewportHeight, rowsPerScreen, fit, "mosaic", 0, span === count);
  if (span === count) {
    return full.height;
  }
  const times = Math.floor(count / span);
  const rest = count % span;
  let height = full.height * times;
  if (rest > 0) {
    height += layoutGallery(
      sample.slice(0, rest),
      width,
      viewportHeight,
      rowsPerScreen,
      fit,
      "mosaic",
      0,
      true,
    ).height;
  }
  return height;
}

function keepPublishedRows(previous: SegmentedLayout, keepEnd: number): GalleryRow[] {
  const rows: GalleryRow[] = [];
  for (const segment of previous.segments) {
    for (const row of segment.template) {
      const last = (row.tiles[row.tiles.length - 1]?.index ?? -1) + segment.start;
      if (last >= keepEnd) {
        return rows;
      }
      if (segment.start === 0 && segment.top === 0) {
        rows.push(row);
        continue;
      }
      rows.push({
        top: segment.top + row.top,
        height: row.height,
        tiles: row.tiles.map((tile) => ({
          ...tile,
          index: tile.index + segment.start,
        })),
      });
    }
  }
  return rows;
}

/**
 * Mosaic rows from trusted sizes only. Unknown files contribute estimated
 * scrollbar height and are not turned into tiles.
 * Published rows are never passed back through `chooseBreaks` in the same layout version.
 * `listingComplete` must be false while names/stats can still grow the list, so the last
 * row stays pending instead of being published and later retracted.
 */
export function layoutMosaicPublished(
  slots: Array<number | null>,
  width: number,
  viewportHeight: number,
  rowsPerScreen: number,
  fit: number,
  previous?: SegmentedLayout | null,
  listingComplete = true,
): SegmentedLayout {
  const layoutKey = mosaicLayoutKey(width, viewportHeight, rowsPerScreen, fit);
  if (slots.length === 0 || width < 1 || viewportHeight < 1) {
    return { height: 0, segments: [], usedAspects: [], publishedEnd: 0, layoutKey };
  }
  const version =
    previous && previous.layoutKey === layoutKey && (previous.publishedEnd ?? 0) <= slots.length
      ? previous
      : null;
  const committedEnd = committedKeepEnd(version, slots.length);
  const keepEnd = thawPublishedKeepEnd(slots, version, committedEnd);
  const used = freezeUsedAspects(slots, version, keepEnd);
  const known = trustedPrefixLength(slots);
  const closed = listingComplete;
  const commitUntil = mosaicCommitEnd(slots, closed);
  if (
    version &&
    version.publishedEnd === committedEnd &&
    keepEnd === committedEnd &&
    keepEnd === known &&
    version.usedAspects.length === used.length &&
    sameAspects(version.usedAspects, used) &&
    !(closed && known === slots.length && commitUntil > keepEnd)
  ) {
    return version;
  }

  const rows = keepEnd > 0 && version ? keepPublishedRows(version, keepEnd) : [];
  const from = publishedEndOf(rows);
  let leftoverHeight = 0;
  if (known > from) {
    const slice: number[] = [];
    for (let index = from; index < known; index += 1) {
      slice.push(slots[index] as number);
    }
    const laid = layoutGallery(
      slice,
      width,
      viewportHeight,
      rowsPerScreen,
      fit,
      "mosaic",
      from,
      closed && known === slots.length,
    );
    const origin =
      rows.length > 0 ? rows[rows.length - 1].top + rows[rows.length - 1].height + TILE_GAP : 0;
    const extra = commitUntil > from ? takeRowsBefore(laid.rows, commitUntil) : [];
    for (const row of extra) {
      rows.push({
        top: origin + row.top,
        height: row.height,
        tiles: row.tiles,
      });
    }
    const takenHeight = extra.length > 0 ? extra[extra.length - 1].top + extra[extra.length - 1].height : 0;
    leftoverHeight = Math.max(0, laid.height - takenHeight);
  }

  const publishedEnd = publishedEndOf(rows);
  const unknownHeight = estimateUniformTail(
    Math.max(0, slots.length - known),
    width,
    viewportHeight,
    rowsPerScreen,
    fit,
    meanTrustedAspect(slots, known),
  );
  const publishedHeight =
    rows.length > 0 ? rows[rows.length - 1].top + rows[rows.length - 1].height : 0;
  const height = publishedHeight + leftoverHeight + unknownHeight;
  if (rows.length === 0) {
    return { height, segments: [], usedAspects: used, publishedEnd: 0, layoutKey };
  }
  return {
    height,
    segments: [
      {
        start: 0,
        end: publishedEnd,
        top: 0,
        height: publishedHeight,
        template: rows,
        stacked: true,
      },
    ],
    usedAspects: used,
    publishedEnd,
    layoutKey,
  };
}
