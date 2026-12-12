/** Зазор между верхом панели и низом последнего ряда (кнопки на плитке). */
export const BOTTOM_SCROLL_PAD_GAP_PX = 12;

/** Сколько места нужно снизу viewport, чтобы панель не накрывала последний ряд. */
export function bottomScrollPadNeeded(
  dockHeight: number,
  edgePx: number,
  gapPx = BOTTOM_SCROLL_PAD_GAP_PX,
): number {
  if (dockHeight <= 0) {
    return 0;
  }
  return Math.max(0, dockHeight) + Math.max(0, edgePx) + Math.max(0, gapPx);
}

/**
 * Фактический end-pad для scroll container.
 * Не создаёт лишнюю прокрутку, если контент и так заканчивается выше зоны панели.
 */
export function resolveBottomScrollPad(
  needed: number,
  contentHeight: number,
  viewportHeight: number,
): number {
  if (needed <= 0 || viewportHeight <= 0) {
    return 0;
  }
  const clearLine = viewportHeight - needed;
  if (contentHeight <= clearLine) {
    return 0;
  }
  return needed;
}

/** Высота раскладки, если короткая сетка заходит в зону нижней панели. */
export function layoutHeightAboveDock(
  viewportHeight: number,
  contentHeight: number,
  reserve: number,
): number | null {
  if (reserve <= 0 || viewportHeight <= 0 || contentHeight <= 0) {
    return null;
  }
  if (contentHeight > viewportHeight) {
    return null;
  }
  const clearLine = viewportHeight - reserve;
  if (contentHeight <= clearLine) {
    return null;
  }
  return Math.max(1, clearLine);
}
