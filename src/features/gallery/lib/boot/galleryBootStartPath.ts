export type GalleryBootNoticeKey =
    | 'gallery.bootLastFolderUnavailable'
    | 'gallery.bootLastFolderFailed';

export type GalleryBootStartPathResult = {
    startPath: string | null;
    noticeKey: GalleryBootNoticeKey | null;
    /**
     * Путь уже мёртвый. Его нужно забыть, иначе тост повторится
     * на каждом запуске, пока пользователь остаётся на главном экране.
     */
    dropLastFolder: boolean;
};

/**
 * Какую папку открыть при старте по настройке и запомненному пути.
 * Проверка доступности передаётся снаружи, чтобы функция оставалась чистой.
 */
export async function resolveGalleryBootStartPath(
    rememberLastFolder: boolean,
    lastFolderPath: string | null | undefined,
    isDirectoryAccessible: (path: string) => Promise<boolean>,
): Promise<GalleryBootStartPathResult> {
    if (!rememberLastFolder || !lastFolderPath) {
        return { startPath: null, noticeKey: null, dropLastFolder: false };
    }
    try {
        const ok = await isDirectoryAccessible(lastFolderPath);
        if (ok) {
            return {
                startPath: lastFolderPath,
                noticeKey: null,
                dropLastFolder: false,
            };
        }
        return {
            startPath: null,
            noticeKey: 'gallery.bootLastFolderUnavailable',
            dropLastFolder: true,
        };
    } catch {
        return {
            startPath: null,
            noticeKey: 'gallery.bootLastFolderFailed',
            dropLastFolder: false,
        };
    }
}
