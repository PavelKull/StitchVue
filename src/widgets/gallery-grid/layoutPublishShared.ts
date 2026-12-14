import {
  ESTIMATED_ASPECT,
  isTrustedAspect,
  type SegmentedLayout,
} from "./layout.ts";

export function mosaicLayoutKey(
  width: number,
  viewportHeight: number,
  rowsPerScreen: number,
  fit: number,
): string {
  return `${width}|${viewportHeight}|${rowsPerScreen}|${fit}`;
}

export function sameAspects(left: number[], right: number[]): boolean {
  if (left.length !== right.length) {
    return false;
  }
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) {
      return false;
    }
  }
  return true;
}

export function meanTrustedAspect(slots: Array<number | null>, known: number): number {
  if (known <= 0) {
    return ESTIMATED_ASPECT;
  }
  let sum = 0;
  for (let index = 0; index < known; index += 1) {
    sum += slots[index] as number;
  }
  return sum / known;
}

export function committedKeepEnd(previous: SegmentedLayout | null | undefined, slotCount: number): number {
  if (!previous) {
    return 0;
  }
  const published = previous.publishedEnd ?? 0;
  if (published <= 0 || published > slotCount) {
    return 0;
  }
  return published;
}

/** True when display rotation swapped width/height (w/h ↔ h/w), not late metadata drift. */
export function isDisplayRotationAspectSwap(frozen: number, slot: number): boolean {
  if (!isTrustedAspect(frozen) || !isTrustedAspect(slot) || frozen === slot) {
    return false;
  }
  const product = frozen * slot;
  return product > 0.985 && product < 1.015;
}

/** Shrink the frozen published prefix when display rotation changes aspect (B-003). */
export function thawPublishedKeepEnd(
  slots: Array<number | null>,
  previous: SegmentedLayout | null | undefined,
  keepEnd: number,
): number {
  if (!previous || keepEnd <= 0) {
    return keepEnd;
  }
  let thawAt = keepEnd;
  for (let index = 0; index < keepEnd && index < slots.length; index += 1) {
    const slot = slots[index];
    const frozen = previous.usedAspects[index];
    if (frozen === undefined) {
      continue;
    }
    if (isTrustedAspect(slot) && isDisplayRotationAspectSwap(frozen, slot)) {
      thawAt = Math.min(thawAt, index);
    }
  }
  return thawAt;
}

export function freezeUsedAspects(
  slots: Array<number | null>,
  previous: SegmentedLayout | null | undefined,
  keepEnd: number,
): number[] {
  const used: number[] = [];
  for (let index = 0; index < slots.length; index += 1) {
    if (index < keepEnd && previous && index < previous.usedAspects.length) {
      used.push(previous.usedAspects[index]);
      continue;
    }
    const slot = slots[index];
    used.push(isTrustedAspect(slot) ? slot : ESTIMATED_ASPECT);
  }
  return used;
}
