import { useCallback, type MutableRefObject, type RefObject } from 'react';
import { firstGeometryRange } from '../../../../widgets/gallery-grid/layout.ts';
import {
    setGeometryRange,
    setVisibleRange,
} from '../../api/galleryGeometryApi.ts';

type VisibleRange = Parameters<typeof setVisibleRange>[0];

export function useGalleryScrollReporting(options: {
    viewportRef: RefObject<HTMLElement | null>;
    rowsRef: MutableRefObject<number>;
    scrollTopRef: MutableRefObject<number>;
    notifyGalleryScrollTop: (top: number, previousTop: number) => void;
    reportScrollActivity: (top: number) => void;
}) {
    const {
        viewportRef,
        rowsRef,
        scrollTopRef,
        notifyGalleryScrollTop,
        reportScrollActivity,
    } = options;

    const reportVisible = useCallback((
        start: number,
        end: number,
        tier: number,
        focusStart: number,
        focusEnd: number,
    ) => {
        const range: VisibleRange = { start, end, focusStart, focusEnd, tier };
        void setVisibleRange(range);
    }, []);

    const reportGeometry = useCallback((start: number, end: number) => {
        void setGeometryRange(start, end);
    }, []);

    const reportGeometryRange = useCallback((fileCount: number) => {
        const node = viewportRef.current;
        const range = firstGeometryRange(
            node?.clientWidth ?? 0,
            node?.clientHeight ?? 0,
            rowsRef.current,
            fileCount,
        );
        if (range.end > 0) {
            void setGeometryRange(range.start, range.end);
        }
    }, [rowsRef, viewportRef]);

    const reportGalleryScrollActivity = useCallback(
        (top: number) => {
            notifyGalleryScrollTop(top, scrollTopRef.current);
            reportScrollActivity(top);
        },
        [notifyGalleryScrollTop, reportScrollActivity, scrollTopRef],
    );

    return {
        reportVisible,
        reportGeometry,
        reportGeometryRange,
        reportGalleryScrollActivity,
    };
}
