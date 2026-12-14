import { useEffect, useLayoutEffect, type Dispatch, type ReactNode, type RefObject, type SetStateAction } from "react";
import { compensateHeaderScrollTop, FOLDER_HEADER_TOP_PX } from "./folderHeaderScroll";

type UseStitchVueGridScrollArgs = {
  viewportRef: RefObject<HTMLDivElement | null>;
  folderHeaderShellRef: RefObject<HTMLDivElement | null>;
  folderHeaderInnerRef: RefObject<HTMLDivElement | null>;
  folderHeader: ReactNode;
  folderHeaderKey: string;
  animateHeaderHeight: boolean;
  folderHeaderExiting: boolean;
  naturalHeaderHeight: number;
  setNaturalHeaderHeight: Dispatch<SetStateAction<number>>;
  clipHeaderHeight: number;
  setClipHeaderHeight: Dispatch<SetStateAction<number>>;
  setLayoutHeaderOffset: Dispatch<SetStateAction<number>>;
  layoutHeaderOffset: number;
  lastHeaderHeightForScroll: RefObject<number>;
  geometryKeyForHeaderRef: RefObject<string>;
  directoryForHeaderRef: RefObject<string | null | undefined>;
  pendingOpenBaselineRef: RefObject<boolean>;
  onHeaderMorphEndRef: RefObject<(() => void) | undefined>;
  directoryKey: string | null;
  geometryKey: string;
  headerMorphMs: number;
  setScrollTop: Dispatch<SetStateAction<number>>;
};

export function useStitchVueGridScroll({
  viewportRef,
  folderHeaderShellRef,
  folderHeaderInnerRef,
  folderHeader,
  folderHeaderKey,
  animateHeaderHeight,
  folderHeaderExiting,
  naturalHeaderHeight,
  setNaturalHeaderHeight,
  clipHeaderHeight,
  setClipHeaderHeight,
  setLayoutHeaderOffset,
  layoutHeaderOffset,
  lastHeaderHeightForScroll,
  geometryKeyForHeaderRef,
  directoryForHeaderRef,
  pendingOpenBaselineRef,
  onHeaderMorphEndRef,
  directoryKey,
  geometryKey,
  headerMorphMs,
  setScrollTop,
}: UseStitchVueGridScrollArgs) {
  useLayoutEffect(() => {
    const node = folderHeaderInnerRef.current;
    if (!node || !folderHeader) {
      setNaturalHeaderHeight(0);
      return;
    }
    const measure = () => {
      setNaturalHeaderHeight(node.offsetHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [folderHeader, folderHeaderKey]);

  useLayoutEffect(() => {
    if (folderHeaderExiting) {
      if (!animateHeaderHeight) {
        setClipHeaderHeight(0);
        return;
      }
      if (naturalHeaderHeight <= 0) {
        setClipHeaderHeight(0);
        return;
      }
      setClipHeaderHeight((prev) => {
        if (prev === 0) {
          return naturalHeaderHeight;
        }
        return 0;
      });
      return;
    }
    setClipHeaderHeight(naturalHeaderHeight);
  }, [animateHeaderHeight, folderHeaderExiting, naturalHeaderHeight]);

  useEffect(() => {
    if (!folderHeaderExiting || !animateHeaderHeight || naturalHeaderHeight <= 0) {
      return;
    }
    if (clipHeaderHeight !== naturalHeaderHeight) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      setClipHeaderHeight(0);
    });
    return () => cancelAnimationFrame(frame);
  }, [folderHeaderExiting, animateHeaderHeight, clipHeaderHeight, naturalHeaderHeight]);

  const syncLayoutHeaderOffset = () => {
    const shell = folderHeaderShellRef.current;
    if (!shell || !folderHeader) {
      setLayoutHeaderOffset(0);
      return;
    }
    setLayoutHeaderOffset(shell.getBoundingClientRect().height);
  };

  useLayoutEffect(() => {
    syncLayoutHeaderOffset();
  }, [folderHeader, folderHeaderKey, clipHeaderHeight, naturalHeaderHeight, folderHeaderExiting]);

  useEffect(() => {
    if (!folderHeader || !animateHeaderHeight) {
      return;
    }
    let active = true;
    let frame = 0;
    const loop = () => {
      if (!active) {
        return;
      }
      syncLayoutHeaderOffset();
      frame = window.requestAnimationFrame(loop);
    };
    frame = window.requestAnimationFrame(loop);
    const stop = window.setTimeout(() => {
      active = false;
      window.cancelAnimationFrame(frame);
      syncLayoutHeaderOffset();
      onHeaderMorphEndRef.current?.();
    }, headerMorphMs + 48);
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
      window.clearTimeout(stop);
    };
  }, [folderHeader, animateHeaderHeight, folderHeaderExiting, naturalHeaderHeight, clipHeaderHeight]);

  useLayoutEffect(() => {
    const node = viewportRef.current;
    if (!node) {
      return;
    }
    const next = layoutHeaderOffset;
    const previous = lastHeaderHeightForScroll.current;
    const directoryChanged = directoryForHeaderRef.current !== directoryKey;
    if (directoryChanged) {
      directoryForHeaderRef.current = directoryKey;
      geometryKeyForHeaderRef.current = geometryKey;
      lastHeaderHeightForScroll.current = next;
      pendingOpenBaselineRef.current = true;
      return;
    }
    const geometryChanged = geometryKeyForHeaderRef.current !== geometryKey;
    geometryKeyForHeaderRef.current = geometryKey;
    if (geometryChanged) {
      lastHeaderHeightForScroll.current = next;
      pendingOpenBaselineRef.current = false;
      return;
    }
    if (pendingOpenBaselineRef.current) {
      lastHeaderHeightForScroll.current = next;
      if (node.scrollTop > FOLDER_HEADER_TOP_PX) {
        pendingOpenBaselineRef.current = false;
      } else {
        if (node.scrollTop !== 0) {
          node.scrollTop = 0;
          setScrollTop(0);
        }
        if (!folderHeader || next > 0 || previous === next) {
          pendingOpenBaselineRef.current = false;
        }
        return;
      }
    }
    if (previous === next) {
      return;
    }
    if (animateHeaderHeight) {
      lastHeaderHeightForScroll.current = next;
      if (node.scrollTop <= FOLDER_HEADER_TOP_PX) {
        node.scrollTop = 0;
        setScrollTop(0);
      }
      return;
    }
    const maxScroll = Math.max(0, node.scrollHeight - node.clientHeight);
    const top = compensateHeaderScrollTop(node.scrollTop, previous, next, maxScroll);
    lastHeaderHeightForScroll.current = next;
    if (node.scrollTop !== top) {
      node.scrollTop = top;
    }
    setScrollTop(node.scrollTop);
  }, [layoutHeaderOffset, animateHeaderHeight, directoryKey, geometryKey, folderHeader]);

  return syncLayoutHeaderOffset;
}
