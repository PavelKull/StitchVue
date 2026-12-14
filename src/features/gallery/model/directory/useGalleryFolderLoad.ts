import { invoke } from '@tauri-apps/api/core';
import {
    type Dispatch,
    type MutableRefObject,
    type SetStateAction,
} from 'react';
import type { LayoutMode } from '../../../../entities/gallery/layoutMode';
import type { DirectoryView, FolderShortcut } from '../../../../entities/folder/types';
import type { ImageFile, ImageMeta, ThumbInfo } from '../../../../entities/image/types';
import type { FavoritesServiceFolderHideOverlay } from '../../../favorites/lib/favoriteMassUnfavoriteOptimistic';
import { logMassUnfavoriteDiag } from '../../../favorites/lib/favoriteMassUnfavoriteDiag';
import {
    filterFoldersForOptimisticServiceHide,
    shouldRetainMassUnfavoriteGateOnLoad,
    type MassUnfavoriteOptimisticParentNav,
} from '../../../favorites/lib/massUnfavoriteNavigation';
import { beginDirectorySession } from '../../api/gallerySessionApi';
import { startIndexing } from '../../api/galleryIndexingApi';
import {
    recallHotFolder,
    rememberHotFolder,
    retainUnchanged,
} from '../../lib/cache/folderHotCache';
import { withLocalizedDirectory } from '../../lib/directory/galleryDirectoryView';
import { sortPhotos, type GallerySort } from '../../lib/listing/galleryOrder';
import { setHoverFolderSession } from '../../lib/viewer/galleryHover';
import { cancelViewerPreload } from '../../lib/viewer/viewerPreload';
import type { HoverController } from '../../lib/pipeline/hoverPrefetch';
import type { PhotoFlipRequest } from '../../../../widgets/gallery-grid/photoDeleteFlip';
import { pathKey } from '../../../selection/lib/selection';
import type { SelectionState } from '../../../selection/lib/selection';
import { resetSelectionOnFolderChange } from '../../../selection/lib/selectionMode';
import type { UnfavoriteGate } from '../../../selection/lib/unfavoriteGate';
import {
    browseDirectory,
    selectFolder,
} from '../../../select-folder/lib/selectFolder';
import { saveGallerySessionMemory } from '../../../settings/lib/gallerySessionMemory';
import type { AppPreferences } from '../../../settings/lib/settingsPreferences';

export type UseGalleryFolderLoadOptions = {
    requestId: MutableRefObject<number>;
    photoFlipGen: MutableRefObject<number>;
    setPhotoFlip: Dispatch<SetStateAction<PhotoFlipRequest | null>>;
    setError: Dispatch<SetStateAction<string | null>>;
    setSelection: Dispatch<SetStateAction<SelectionState>>;
    setSelectionMode: Dispatch<SetStateAction<boolean>>;
    setConfirmMove: (value: null) => void;
    setUnfavoritePrompt: (value: null) => void;
    setFavoriteMissingOrigin: (value: null) => void;
    unfavoriteGateRef: MutableRefObject<UnfavoriteGate>;
    optimisticFavoritesFolderHideRef: MutableRefObject<FavoritesServiceFolderHideOverlay | null>;
    backgroundUnfavoriteRef: MutableRefObject<boolean>;
    massUnfavoriteOptimisticParentNavRef: MutableRefObject<MassUnfavoriteOptimisticParentNav | null>;
    releaseUnfavoriteGate: (reason?: string) => void;
    setRestorePrompt: (value: null) => void;
    setFolderHeaderMorph: Dispatch<SetStateAction<boolean>>;
    setFolderExitingKey: Dispatch<SetStateAction<string | null>>;
    setFolderEnteringKey: Dispatch<SetStateAction<string | null>>;
    folderCollapseTimerRef: MutableRefObject<number>;
    folderEnterTimerRef: MutableRefObject<number>;
    scanFolderRef: MutableRefObject<string | null>;
    listingRescanRef: MutableRefObject<boolean>;
    setFolderListingBusy: Dispatch<SetStateAction<boolean>>;
    folderListingBusyRef: MutableRefObject<boolean>;
    beginFolderThumbProgress: (sessionId: number) => void;
    setViewerIndex: Dispatch<SetStateAction<number | null>>;
    hoverRef: MutableRefObject<HoverController | null>;
    viewRef: MutableRefObject<DirectoryView>;
    gallerySortRef: MutableRefObject<GallerySort>;
    layoutModeRef: MutableRefObject<LayoutMode>;
    rowsRef: MutableRefObject<number>;
    scrollTopRef: MutableRefObject<number>;
    metaRef: MutableRefObject<Map<string, ImageMeta>>;
    thumbsRef: MutableRefObject<Map<string, ThumbInfo>>;
    preferencesRef: MutableRefObject<AppPreferences>;
    refreshDrivesRef: MutableRefObject<(force?: boolean) => void>;
    resetScrollActivityRef: MutableRefObject<() => void>;
    scrollRestoreToken: MutableRefObject<number>;
    setScrollRestore: Dispatch<SetStateAction<{ token: number; top: number }>>;
    setGallerySort: Dispatch<SetStateAction<GallerySort>>;
    setRowsPerScreen: Dispatch<SetStateAction<number>>;
    failedRef: MutableRefObject<Map<string, string>>;
    thumbSeen: MutableRefObject<boolean>;
    setMetaVersion: Dispatch<SetStateAction<number>>;
    setThumbVersion: Dispatch<SetStateAction<number>>;
    setFailedVersion: Dispatch<SetStateAction<number>>;
    setView: Dispatch<SetStateAction<DirectoryView>>;
    setStatus: Dispatch<SetStateAction<'scanning' | 'ready' | 'error'>>;
    seedFolderThumbProgress: (sessionId: number, images: ImageFile[]) => void;
    syncFavoritesFolderPendingCreate: (
        parentDirectory: string | null,
        folders?: readonly FolderShortcut[],
    ) => void;
    beginFolderExitAnimation: (removedKey: string) => void;
    recordHistory: (path: string | null) => void;
    applyHomeDrivesSnapshot: (drives: FolderShortcut[]) => void;
    indexedPathsRef: MutableRefObject<string[]>;
    reportGeometryRange: (fileCount: number) => void;
    syncDisplayRotations: (paths: string[]) => void | Promise<void>;
    syncFolderThumbnailsPending: () => void;
};

export function useGalleryFolderLoad(options: UseGalleryFolderLoadOptions) {
    const {
        requestId,
        photoFlipGen,
        setPhotoFlip,
        setError,
        setSelection,
        setSelectionMode,
        setConfirmMove,
        setUnfavoritePrompt,
        setFavoriteMissingOrigin,
        unfavoriteGateRef,
        optimisticFavoritesFolderHideRef,
        backgroundUnfavoriteRef,
        massUnfavoriteOptimisticParentNavRef,
        releaseUnfavoriteGate,
        setRestorePrompt,
        setFolderHeaderMorph,
        setFolderExitingKey,
        setFolderEnteringKey,
        folderCollapseTimerRef,
        folderEnterTimerRef,
        scanFolderRef,
        listingRescanRef,
        setFolderListingBusy,
        folderListingBusyRef,
        beginFolderThumbProgress,
        setViewerIndex,
        hoverRef,
        viewRef,
        gallerySortRef,
        layoutModeRef,
        rowsRef,
        scrollTopRef,
        metaRef,
        thumbsRef,
        preferencesRef,
        refreshDrivesRef,
        resetScrollActivityRef,
        scrollRestoreToken,
        setScrollRestore,
        setGallerySort,
        setRowsPerScreen,
        failedRef,
        thumbSeen,
        setMetaVersion,
        setThumbVersion,
        setFailedVersion,
        setView,
        setStatus,
        seedFolderThumbProgress,
        syncFavoritesFolderPendingCreate,
        beginFolderExitAnimation,
        recordHistory,
        applyHomeDrivesSnapshot,
        indexedPathsRef,
        reportGeometryRange,
        syncDisplayRotations,
        syncFolderThumbnailsPending,
    } = options;

    function stashOpenFolder() {
        const current = viewRef.current;
        if (!current.path || current.images.length === 0) {
            return;
        }
        rememberHotFolder({
            path: current.path,
            title: current.title,
            parent: current.parent,
            folders: current.folders,
            images: current.images,
            sort: gallerySortRef.current,
            layoutMode: layoutModeRef.current,
            rowsPerScreen: rowsRef.current,
            scrollTop: scrollTopRef.current,
            meta: [...metaRef.current.entries()],
            thumbs: [...thumbsRef.current.entries()],
        });
    }

    async function load(
        path: string | null,
        record = true,
        focusImagePath: string | null = null,
    ) {
        if (path === null) {
            // Принудительно: повторный mount не должен оставлять сайдбар на брошенном запросе «loading».
            refreshDrivesRef.current(true);
        }
        const id = requestId.current + 1;
        requestId.current = id;
        photoFlipGen.current += 1;
        setPhotoFlip(null);
        setError(null);
        {
            const reset = resetSelectionOnFolderChange(
                path ? pathKey(path) : null,
            );
            setSelection(reset.selection);
            setSelectionMode(reset.selectionMode);
        }
        setConfirmMove(null);
        setUnfavoritePrompt(null);
        setFavoriteMissingOrigin(null);
        const retainUnfavoriteGate = shouldRetainMassUnfavoriteGateOnLoad({
            targetPath: path,
            gateSessionId: unfavoriteGateRef.current.sessionId,
            hide: optimisticFavoritesFolderHideRef.current,
            backgroundUnfavorite: backgroundUnfavoriteRef.current,
            optimisticParentNav: massUnfavoriteOptimisticParentNavRef.current,
        });
        logMassUnfavoriteDiag({
            stage: retainUnfavoriteGate ? 'load_retain_gate' : 'load_release_gate',
            operationId: unfavoriteGateRef.current.sessionId ?? undefined,
            navigationSessionId: id,
            retainGate: retainUnfavoriteGate,
        });
        if (!retainUnfavoriteGate) {
            releaseUnfavoriteGate('load');
        }
        setRestorePrompt(null);
        setFolderHeaderMorph(false);
        setFolderExitingKey(null);
        setFolderEnteringKey(null);
        window.clearTimeout(folderCollapseTimerRef.current);
        folderCollapseTimerRef.current = 0;
        window.clearTimeout(folderEnterTimerRef.current);
        folderEnterTimerRef.current = 0;
        scanFolderRef.current = path;
        listingRescanRef.current = true;
        setFolderListingBusy(true);
        folderListingBusyRef.current = true;
        beginFolderThumbProgress(id);
        setViewerIndex(null);
        cancelViewerPreload({ clearCache: true, reason: 'folder' });
        setHoverFolderSession(id);
        hoverRef.current?.leaveFolder();
        hoverRef.current?.leavePhoto();
        await beginDirectorySession(id, path);
        stashOpenFolder();
        scrollTopRef.current = 0;
        resetScrollActivityRef.current();
        scrollRestoreToken.current += 1;
        setScrollRestore({ token: scrollRestoreToken.current, top: 0 });
        const hot = path ? recallHotFolder(path) : null;
        const loadHide = optimisticFavoritesFolderHideRef.current;
        if (hot) {
            setGallerySort(hot.sort);
            if (!preferencesRef.current.rememberZoom) {
                setRowsPerScreen(hot.rowsPerScreen);
            }
            metaRef.current = new Map(hot.meta);
            thumbsRef.current = new Map(hot.thumbs);
            failedRef.current = new Map();
            thumbSeen.current = hot.thumbs.length > 0;
            setMetaVersion((value) => value + 1);
            setThumbVersion((value) => value + 1);
            setFailedVersion((value) => value + 1);
            setView({
                title: hot.title,
                path: hot.path,
                parent: hot.parent,
                folders: filterFoldersForOptimisticServiceHide(
                    hot.folders,
                    loadHide,
                    hot.path,
                ),
                images: hot.images,
                serviceRole: null,
            });
            setStatus('ready');
            seedFolderThumbProgress(id, hot.images);
        } else {
            setStatus('scanning');
            if (path) {
                metaRef.current = new Map();
                thumbsRef.current = new Map();
                failedRef.current = new Map();
                thumbSeen.current = false;
                setView((current) => ({
                    ...current,
                    path,
                    title: path.split(/[\\/]/).filter(Boolean).pop() ?? path,
                    images: [],
                    folders: [],
                    serviceRole: null,
                }));
                seedFolderThumbProgress(id, []);
            } else {
                seedFolderThumbProgress(id, []);
            }
        }
        try {
            const next = await browseDirectory(path, id);
            if (requestId.current !== id) {
                return;
            }
            if (hot) {
                retainUnchanged(
                    hot.images,
                    next.images,
                    metaRef.current,
                    thumbsRef.current,
                    failedRef.current,
                );
            } else {
                metaRef.current = new Map();
                thumbsRef.current = new Map();
                thumbSeen.current = false;
                failedRef.current = new Map();
            }
            setMetaVersion((value) => value + 1);
            setThumbVersion((value) => value + 1);
            setFailedVersion((value) => value + 1);
            const folderHide = optimisticFavoritesFolderHideRef.current;
            let browseView = next;
            if (
                folderHide &&
                next.path &&
                pathKey(next.path) === pathKey(folderHide.parentDirectory)
            ) {
                browseView = {
                    ...next,
                    folders: next.folders.filter(
                        (folder) =>
                            pathKey(folder.path) !==
                            pathKey(folderHide.folderPath),
                    ),
                };
            }
            setView(withLocalizedDirectory(browseView));
            setStatus('ready');
            seedFolderThumbProgress(id, next.images);
            if (browseView.path && !browseView.serviceRole) {
                syncFavoritesFolderPendingCreate(
                    browseView.path,
                    browseView.folders,
                );
            } else {
                syncFavoritesFolderPendingCreate(null);
            }
            if (
                folderHide &&
                next.path &&
                pathKey(next.path) === pathKey(folderHide.parentDirectory) &&
                next.folders.some(
                    (folder) =>
                        pathKey(folder.path) === pathKey(folderHide.folderPath),
                )
            ) {
                const gateSession = unfavoriteGateRef.current.sessionId;
                if (
                    gateSession &&
                    folderHide.operationId === gateSession
                ) {
                    // Скрытие плитки уже применено — без повторной exit-анимации.
                } else {
                    beginFolderExitAnimation(pathKey(folderHide.folderPath));
                }
            }
            if (record) {
                recordHistory(next.path);
            }
            if (next.path === null) {
                // Домашний список уже содержит диски; сайдбар синхронизируем, даже если list_drives медленный или брошен.
                const homeDrives = next.folders.filter(
                    (folder) => folder.kind === 'drive',
                );
                applyHomeDrivesSnapshot(homeDrives);
            } else {
                void invoke('remember_folder', {
                    path: next.path,
                    name: next.title,
                });
                if (preferencesRef.current.rememberLastFolder) {
                    saveGallerySessionMemory({ lastFolderPath: next.path });
                }
            }
            const sorted = sortPhotos(next.images, gallerySortRef.current);
            indexedPathsRef.current = sorted.map((file) => file.path);
            if (sorted.length > 0 && next.path) {
                void startIndexing(next.path, sorted, id);
                reportGeometryRange(sorted.length);
            }
            if (focusImagePath) {
                const index = sorted.findIndex(
                    (file) => pathKey(file.path) === pathKey(focusImagePath),
                );
                if (index >= 0) {
                    setViewerIndex(index);
                }
            }
            void syncDisplayRotations(sorted.map((file) => file.path));
        } catch (browseError) {
            if (requestId.current !== id) {
                return;
            }
            setStatus('error');
            setError(
                browseError instanceof Error
                    ? browseError.message
                    : String(browseError),
            );
        } finally {
            if (requestId.current === id) {
                listingRescanRef.current = false;
                folderListingBusyRef.current = false;
                setFolderListingBusy(false);
                syncFolderThumbnailsPending();
            }
        }
    }

    async function openFolder() {
        const selected = await selectFolder();
        if (selected) {
            await load(selected);
        }
    }

    return { load, openFolder, stashOpenFolder };
}
