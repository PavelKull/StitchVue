import { invoke } from '@tauri-apps/api/core';
import { type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { TFunction } from 'i18next';
import type { ServiceRole } from '../../../entities/folder/serviceFolder';
import type {
    DirectoryView,
    FolderShortcut,
} from '../../../entities/folder/types';
import type {
    ImageFile,
    ImageMeta,
    ThumbInfo,
} from '../../../entities/image/types';
import type { LayoutMode } from '../../../entities/gallery/layoutMode';
import { samePathList } from '../../gallery/lib/indexing/indexingPathEquality';
import { browseDirectory } from '../../select-folder/lib/selectFolder';
import {
    captureVisiblePhotoRects,
    shouldStartPhotoFlip,
    type PhotoFlipRequest,
} from '../../../widgets/gallery-grid/photoDeleteFlip';
import {
    sortPhotos,
    viewerIndexAfterRemoval,
    type GallerySort,
} from '../../gallery/lib/listing/galleryOrder';
import {
    forgetHotFolder,
    retainUnchanged,
} from '../../gallery/lib/cache/folderHotCache';
import { startIndexing } from '../../gallery/api/galleryIndexingApi';
import { pathKey, pruneSelection, type SelectionState } from '../lib/selection';
import {
    needsMoveConfirm,
    operationId,
    operationNotice,
    summarize,
    type FileAction,
    type FileOperationProgress,
    type FileOperationResult,
    type FileOperationState,
    type OperationNotice,
    type RestoreTrashResult,
    type ServiceFolderLocation,
    favoritesNeedsReviewNotice,
    favoritesPartialSuccessNotice,
} from '../lib/fileOperation';
import {
    batchAddNoticeToneAfterDiskTruth,
    classifyAttemptedFavoriteAddsAgainstDisk,
    mayAnnounceAllBatchFailed,
    refetchFavoriteOriginPathsAfterIpcFailure,
} from '../../favorites/lib/favoritesDiskTruthAfterIpc';
import {
    applyFavoriteOverlayPendingBatch,
    clearFavoriteOverlayForOperation,
    clearFavoriteOverlayIfGeneration,
    isTerminalFavoriteAddOutcomeStatus,
    isFavoriteOverlayBlockingAdd,
    nextFavoriteOverlayGeneration,
    rollbackIndeterminateFavoriteOverlay,
    type FavoriteOverlayMap,
} from '../../favorites/lib/favoriteOptimisticOverlay';
import {
    favoriteNeedsReviewNotice,
    shouldAnnounceFullFavoriteSuccess,
} from '../../favorites/lib/favoritePathsServerSync';
import { browseErrorLooksLikeMissingFolder } from '../../favorites/lib/favoritesCollectionLifecycle';
import type { FavoritesServiceFolderHideOverlay } from '../../favorites/lib/favoriteMassUnfavoriteOptimistic';
import type { FavoritesOperationCoordinator } from '../../favorites/lib/favoritesOperationCoordinator';
import {
    startFavoritePerfSession,
    sumFileBytes,
    type FavoritePerfSession,
} from '../../favorites/lib/favoritePerfDiag';
import type { UnfavoriteGate } from '../lib/unfavoriteGate';
import { withLocalizedDirectory } from '../../gallery/lib/directory/galleryDirectoryView';
import { formatInvokeError } from '../../../shared/i18n';
import { recycleLocalTrashFile } from '../../trash/trashApi';
import type { AppPreferences } from '../../settings/lib/settingsPreferences';
export type GalleryFileActionQueueBridge = {
    tryQueueFavoriteAdds: (
        files: readonly ImageFile[],
        directory: string,
    ) => boolean;
    bumpFavoriteAddQueueRevision: () => void;
    noteFavoritePathsConfirmedLocalMutation: () => void;
    fetchFavoriteOriginPaths: (directory: string) => void;
    tryCleanupEmptyFavoritesFolderAfterQueuedAdds: (
        directory: string,
    ) => void | Promise<void>;
    drainFavoriteAddQueue: (directory: string) => void | Promise<void>;
};

export type UseGalleryFileActionsInput = {
    viewRef: MutableRefObject<DirectoryView>;
    orderedRef: MutableRefObject<readonly ImageFile[]>;
    selectionRef: MutableRefObject<SelectionState>;
    viewerIndexRef: MutableRefObject<number | null>;
    fileOperationRef: MutableRefObject<FileOperationState | null>;
    preferencesRef: MutableRefObject<AppPreferences>;
    favoritesCoordinatorRef: MutableRefObject<FavoritesOperationCoordinator>;
    favoriteOverlayRef: MutableRefObject<FavoriteOverlayMap>;
    favoriteOverlayGenerationsRef: MutableRefObject<Map<string, number>>;
    photoGridViewportRef: MutableRefObject<HTMLDivElement | null>;
    photoFlipGen: MutableRefObject<number>;
    layoutMode: LayoutMode;
    rowsPerScreen: number;
    suppressFolderRefreshUntilRef: MutableRefObject<number>;
    requestId: MutableRefObject<number>;
    scrollTopRef: MutableRefObject<number>;
    listingRescanRef: MutableRefObject<boolean>;
    folderListingBusyRef: MutableRefObject<boolean>;
    metaRef: MutableRefObject<Map<string, ImageMeta>>;
    thumbsRef: MutableRefObject<Map<string, ThumbInfo>>;
    failedRef: MutableRefObject<Map<string, string>>;
    scrollRestoreToken: MutableRefObject<number>;
    gallerySortRef: MutableRefObject<GallerySort>;
    indexedPathsRef: MutableRefObject<string[]>;
    loadImplRef: MutableRefObject<
        (
            path: string | null,
            record?: boolean,
            focusImagePath?: string | null,
        ) => Promise<void>
    >;
    scheduleFolderRefreshRef: MutableRefObject<(path: string) => void>;
    optimisticFavoritesFolderHideRef: MutableRefObject<FavoritesServiceFolderHideOverlay | null>;
    unfavoriteGateRef: MutableRefObject<UnfavoriteGate>;
    busyPaths: ReadonlySet<string>;
    queueBridgeRef: MutableRefObject<GalleryFileActionQueueBridge>;
    setConfirmMove: Dispatch<SetStateAction<ImageFile[] | null>>;
    setFileNotice: Dispatch<SetStateAction<OperationNotice | null>>;
    setFavoriteOverlay: Dispatch<SetStateAction<FavoriteOverlayMap>>;
    setFileOperation: Dispatch<SetStateAction<FileOperationState | null>>;
    setFileProgress: Dispatch<SetStateAction<FileOperationProgress | null>>;
    setPhotoFlip: Dispatch<SetStateAction<PhotoFlipRequest | null>>;
    setView: Dispatch<SetStateAction<DirectoryView>>;
    setSelection: Dispatch<SetStateAction<SelectionState>>;
    setViewerIndex: Dispatch<SetStateAction<number | null>>;
    setFavoritePaths: Dispatch<SetStateAction<ReadonlySet<string>>>;
    setFolderListingBusy: Dispatch<SetStateAction<boolean>>;
    setMetaVersion: Dispatch<SetStateAction<number>>;
    setThumbVersion: Dispatch<SetStateAction<number>>;
    setFailedVersion: Dispatch<SetStateAction<number>>;
    setScrollRestore: Dispatch<
        SetStateAction<{ token: number; top: number }>
    >;
    setRestorePrompt: Dispatch<
        SetStateAction<{ file: ImageFile; code: string } | null>
    >;
    setBusyPaths: Dispatch<SetStateAction<ReadonlySet<string>>>;
    syncFavoritesFolderPendingCreate: (
        parentDirectory: string | null,
        folders?: readonly FolderShortcut[],
    ) => void;
    addServiceFolderToView: (folderPath: string, role: ServiceRole) => void;
    applyRemovedServiceFolder: (
        removed?: ServiceFolderLocation | null,
    ) => void;
    beginFolderThumbProgress: (id: number) => void;
    seedFolderThumbProgress: (id: number, images: readonly ImageFile[]) => void;
    syncFolderThumbnailsPending: () => void;
    reportGeometryRange: (count: number) => void;
    t: TFunction;
};

export function useGalleryFileActions(input: UseGalleryFileActionsInput) {
    const {
        viewRef,
        orderedRef,
        selectionRef,
        viewerIndexRef,
        fileOperationRef,
        preferencesRef,
        favoritesCoordinatorRef,
        favoriteOverlayRef,
        favoriteOverlayGenerationsRef,
        photoGridViewportRef,
        photoFlipGen,
        layoutMode,
        rowsPerScreen,
        suppressFolderRefreshUntilRef,
        requestId,
        scrollTopRef,
        listingRescanRef,
        folderListingBusyRef,
        metaRef,
        thumbsRef,
        failedRef,
        scrollRestoreToken,
        gallerySortRef,
        indexedPathsRef,
        loadImplRef,
        scheduleFolderRefreshRef,
        optimisticFavoritesFolderHideRef,
        unfavoriteGateRef,
        busyPaths,
        queueBridgeRef,
        setConfirmMove,
        setFileNotice,
        setFavoriteOverlay,
        setFileOperation,
        setFileProgress,
        setPhotoFlip,
        setView,
        setSelection,
        setViewerIndex,
        setFavoritePaths,
        setFolderListingBusy,
        setMetaVersion,
        setThumbVersion,
        setFailedVersion,
        setScrollRestore,
        setRestorePrompt,
        setBusyPaths,
        syncFavoritesFolderPendingCreate,
        addServiceFolderToView,
        applyRemovedServiceFolder,
        beginFolderThumbProgress,
        seedFolderThumbProgress,
        syncFolderThumbnailsPending,
        reportGeometryRange,
        t,
    } = input;

function currentTargets(): ImageFile[] {
    const current = viewRef.current;
    const key = current.path ? pathKey(current.path) : null;
    const orderedFiles = orderedRef.current;
    const ordered = orderedFiles.map((file) => pathKey(file.path));
    const live = pruneSelection(selectionRef.current, key, ordered);
    if (live.paths.length > 0) {
        const chosen = new Set(live.paths);
        return orderedFiles.filter((file) =>
            chosen.has(pathKey(file.path)),
        );
    }
    const index = viewerIndexRef.current;
    return index !== null && orderedFiles[index]
        ? [orderedFiles[index]]
        : [];
}

function runFileAction(
    action: FileAction,
    files: ImageFile[],
    confirmed = false,
) {
    const {
        tryQueueFavoriteAdds,
        bumpFavoriteAddQueueRevision,
        noteFavoritePathsConfirmedLocalMutation,
        fetchFavoriteOriginPaths,
        tryCleanupEmptyFavoritesFolderAfterQueuedAdds,
        drainFavoriteAddQueue,
    } = queueBridgeRef.current;
    if (!viewRef.current.path || files.length === 0) {
        return;
    }
    if (
        action === 'copy_to_local_favorites' &&
        fileOperationRef.current
    ) {
        tryQueueFavoriteAdds(files, viewRef.current.path);
        return;
    }
    if (fileOperationRef.current) {
        return;
    }
    if (viewRef.current.serviceRole) {
        return;
    }
    if (
        action === 'move_to_local_trash' &&
        needsMoveConfirm(
            files.length,
            preferencesRef.current.confirmMove,
        ) &&
        !confirmed
    ) {
        setConfirmMove(files);
        return;
    }
    const id = operationId();
    const directory = viewRef.current.path;
    if (action === 'move_to_local_trash') {
        const conflict =
            favoritesCoordinatorRef.current.conflictForDirectory(
                directory,
            );
        if (conflict.status === 'busy') {
            setFileNotice({
                tone: 'failed',
                text:
                    'Дождитесь завершения операции с избранным, затем повторите.',
                details: [],
            });
            return;
        }
    }
    const silentFavorite =
        action === 'copy_to_local_favorites' && files.length === 1;
    const favoriteAddGenerations = new Map<string, number>();
    if (action === 'copy_to_local_favorites') {
        if (tryQueueFavoriteAdds(files, directory)) {
            syncFavoritesFolderPendingCreate(directory);
            bumpFavoriteAddQueueRevision();
            return;
        }
        syncFavoritesFolderPendingCreate(directory);
        bumpFavoriteAddQueueRevision();
        if (
            files.some((file) =>
                isFavoriteOverlayBlockingAdd(
                    favoriteOverlayRef.current,
                    pathKey(file.path),
                ),
            )
        ) {
            return;
        }
        const pendingBatch: {
            key: string;
            operationId: string;
            desired: boolean;
            generation: number;
        }[] = [];
        for (const file of files) {
            const key = pathKey(file.path);
            const generation = nextFavoriteOverlayGeneration(
                favoriteOverlayGenerationsRef.current,
                key,
            );
            favoriteOverlayGenerationsRef.current.set(key, generation);
            favoriteAddGenerations.set(key, generation);
            pendingBatch.push({
                key,
                operationId: id,
                desired: true,
                generation,
            });
        }
        setFavoriteOverlay((current) =>
            applyFavoriteOverlayPendingBatch(current, pendingBatch),
        );
    }
    fileOperationRef.current = { id, action, directory };
    if (action === 'copy_to_local_favorites') {
        favoritesCoordinatorRef.current.beginFileOperation({
            operationId: id,
            albumDirectory: directory,
        });
    }
    if (!silentFavorite) {
        setFileOperation({ id, action, directory });
        setFileProgress(null);
    }
    setFileNotice(null);
    let favoritePerf: FavoritePerfSession | null = null;
    if (action === 'copy_to_local_favorites') {
        favoritePerf = startFavoritePerfSession({
            operationId: id,
            fileCount: files.length,
            bytesTotal: sumFileBytes(files),
            channel: files.length > 1 ? 'selection' : 'direct',
        });
        favoritePerf.markIpcStart();
    }
    void invoke<FileOperationResult>('run_file_operation', {
        operationId: id,
        currentDirectory: directory,
        action,
        paths: files.map((file) => file.path),
    })
        .then((result) => {
            favoritePerf?.markIpcEnd();
            if (
                !viewRef.current.path ||
                pathKey(viewRef.current.path) !== pathKey(result.directory)
            ) {
                if (action === 'copy_to_local_favorites') {
                    setFavoriteOverlay((current) =>
                        clearFavoriteOverlayForOperation(current, id),
                    );
                    favoritePerf?.finish('skipped');
                }
                return;
            }
            if (action === 'move_to_local_trash') {
                const removed = new Set(
                    result.outcomes
                        .filter((item) => item.status === 'moved')
                        .map((item) => pathKey(item.sourcePath)),
                );
                const open =
                    viewerIndexRef.current !== null
                        ? orderedRef.current[viewerIndexRef.current]
                        : undefined;
                if (
                    shouldStartPhotoFlip({
                        action,
                        requestedCount: files.length,
                        movedCount: removed.size,
                        rustFailed: false,
                    })
                ) {
                    const viewport = photoGridViewportRef.current;
                    const first = captureVisiblePhotoRects(viewport);
                    if (first.length > 0) {
                        photoFlipGen.current += 1;
                        setPhotoFlip({
                            generation: photoFlipGen.current,
                            operationId: id,
                            directoryKey: viewRef.current.path
                                ? pathKey(viewRef.current.path)
                                : null,
                            layoutMode,
                            rowsPerScreen,
                            scrollTop: viewport?.scrollTop ?? 0,
                            first,
                        });
                    }
                }
                setView((current) => ({
                    ...current,
                    images: current.images.filter(
                        (file) => !removed.has(pathKey(file.path)),
                    ),
                }));
                setSelection((current) => ({
                    ...current,
                    paths: current.paths.filter(
                        (item) => !removed.has(item),
                    ),
                    anchor:
                        current.anchor && removed.has(current.anchor)
                            ? null
                            : current.anchor,
                }));
                if (open && removed.has(pathKey(open.path))) {
                    setViewerIndex(
                        viewerIndexAfterRemoval(
                            orderedRef.current.map((file) =>
                                pathKey(file.path),
                            ),
                            viewerIndexRef.current,
                            removed,
                        ),
                    );
                }
            }
            if (action === 'copy_to_local_favorites') {
                // CL-P05: отставание link/journal оставляет status copied, но выставляет favorite_link.
                const journalIncompleteOutcomes = result.outcomes.filter(
                    (item) =>
                        (item.status === 'copied' ||
                            item.status === 'already_exists') &&
                        (item.errorCode === 'favorite_link' ||
                            item.errorCode === 'needs_reconciliation' ||
                            item.errorCode === 'ST_NEEDS_RECONCILIATION'),
                );
                const journalIncomplete = journalIncompleteOutcomes.length > 0;
                const marked = result.outcomes
                    .filter(
                        (item) =>
                            (item.status === 'copied' ||
                                item.status === 'already_exists') &&
                            !item.errorCode,
                    )
                    .map((item) => pathKey(item.sourcePath));
                if (marked.length > 0) {
                    noteFavoritePathsConfirmedLocalMutation();
                    setFavoritePaths((current) => {
                        const next = new Set(current);
                        for (const key of marked) {
                            next.add(key);
                        }
                        return next;
                    });
                }
                if (journalIncomplete) {
                    setFavoriteOverlay((current) =>
                        rollbackIndeterminateFavoriteOverlay(
                            current,
                            journalIncompleteOutcomes.map((o) => o.sourcePath),
                        ),
                    );
                    if (directory) {
                        void fetchFavoriteOriginPaths(directory);
                    }
                } else {
                    for (const item of result.outcomes) {
                        const key = pathKey(item.sourcePath);
                        const generation = favoriteAddGenerations.get(key);
                        if (generation === undefined) {
                            continue;
                        }
                        if (
                            isTerminalFavoriteAddOutcomeStatus(
                                item.status,
                            )
                        ) {
                            setFavoriteOverlay((current) =>
                                clearFavoriteOverlayIfGeneration(
                                    current,
                                    key,
                                    generation,
                                ),
                            );
                        }
                    }
                }
                const summary = summarize(result.outcomes);
                if (
                    favoriteNeedsReviewNotice({
                        journalIncomplete,
                        needsReconciliation: journalIncomplete,
                    })
                ) {
                    const anyDiskOk = marked.length > 0;
                    setFileNotice(
                        anyDiskOk
                            ? favoritesPartialSuccessNotice()
                            : favoritesNeedsReviewNotice(),
                    );
                } else {
                    const quietSuccess =
                        summary.failed === 0 &&
                        shouldAnnounceFullFavoriteSuccess(true, {
                            journalIncomplete: false,
                        });
                    if (!quietSuccess) {
                        setFileNotice(operationNotice(action, summary));
                    }
                }
                if (favoritePerf) {
                    const summary = summarize(result.outcomes);
                    const outcome =
                        summary.failed > 0 &&
                        summary.copied + summary.alreadyExists > 0
                            ? 'partial'
                            : summary.failed > 0
                              ? 'failed'
                              : 'completed';
                    favoritePerf.finish(outcome);
                    favoritePerf = null;
                }
                const addSummary = summarize(result.outcomes);
                if (
                    addSummary.copied + addSummary.alreadyExists === 0 &&
                    addSummary.failed > 0
                ) {
                    void tryCleanupEmptyFavoritesFolderAfterQueuedAdds(
                        directory,
                    );
                }
            } else if (action === 'move_to_local_trash') {
                const summary = summarize(result.outcomes);
                if (summary.failed !== 0) {
                    setFileNotice(operationNotice(action, summary));
                }
            } else {
                const summary = summarize(result.outcomes);
                setFileNotice(operationNotice(action, summary));
            }
            if (result.destinationFolder && result.destinationRole) {
                const role = result.destinationRole;
                const destKey = pathKey(result.destinationFolder);
                const missing = !viewRef.current.folders.some(
                    (folder) => pathKey(folder.path) === destKey,
                );
                if (result.destinationCreated || missing) {
                    addServiceFolderToView(result.destinationFolder, role);
                }
            }
            if (
                action === 'move_to_local_trash' &&
                result.destinationFolder
            ) {
                forgetHotFolder(result.destinationFolder);
            }
            if (
                action !== 'copy_to_local_favorites' &&
                action !== 'move_to_local_trash'
            ) {
                scheduleFolderRefreshRef.current(directory);
            }
        })
        .catch((error: unknown) => {
            favoritePerf?.markIpcEnd();
            if (action === 'copy_to_local_favorites') {
                setFavoriteOverlay((current) =>
                    clearFavoriteOverlayForOperation(current, id),
                );
                // T044b / FR-008: без disk-truth нельзя объявлять «все failed».
                const albumDirectory = directory;
                if (
                    albumDirectory &&
                    viewRef.current.serviceRole !== 'favorites'
                ) {
                    void (async () => {
                        const truth =
                            await refetchFavoriteOriginPathsAfterIpcFailure({
                                directory: albumDirectory,
                                fetchOriginPaths: (dir) =>
                                    invoke<string[]>('favorite_origin_paths', {
                                        directory: dir,
                                    }),
                                isDirectorySessionCurrent: () =>
                                    !!viewRef.current.path &&
                                    pathKey(viewRef.current.path) ===
                                        pathKey(albumDirectory) &&
                                    viewRef.current.serviceRole !==
                                        'favorites',
                            });
                        if (truth.status === 'ok') {
                            const classified =
                                classifyAttemptedFavoriteAddsAgainstDisk(
                                    files.map((file) => file.path),
                                    truth.originPaths,
                                );
                            if (classified.confirmedOnDisk.length > 0) {
                                noteFavoritePathsConfirmedLocalMutation();
                                setFavoritePaths((current) => {
                                    const next = new Set(current);
                                    for (const path of classified.confirmedOnDisk) {
                                        next.add(pathKey(path));
                                    }
                                    return next;
                                });
                            }
                            const tone = batchAddNoticeToneAfterDiskTruth({
                                attempted: files.length,
                                confirmedOnDisk:
                                    classified.confirmedOnDisk.length,
                                diskTruthChecked: true,
                            });
                            if (tone === 'ok') {
                                return;
                            }
                            if (tone === 'partial') {
                                setFileNotice(
                                    favoritesPartialSuccessNotice(),
                                );
                                return;
                            }
                            setFileNotice({
                                tone: 'failed',
                                text: formatInvokeError(error),
                                details: [],
                            });
                            void tryCleanupEmptyFavoritesFolderAfterQueuedAdds(
                                albumDirectory,
                            );
                            return;
                        }
                        if (!mayAnnounceAllBatchFailed(false)) {
                            setFileNotice(favoritesNeedsReviewNotice());
                            if (
                                truth.status !== 'stale_session' &&
                                viewRef.current.path &&
                                pathKey(viewRef.current.path) ===
                                    pathKey(albumDirectory)
                            ) {
                                void fetchFavoriteOriginPaths(albumDirectory);
                            }
                        }
                    })();
                    return;
                }
            }
            setFileNotice({
                tone: 'failed',
                text: formatInvokeError(error),
                details: [],
            });
            favoritePerf?.finish('failed');
            favoritePerf = null;
        })
        .finally(() => {
            if (fileOperationRef.current?.id === id) {
                fileOperationRef.current = null;
            }
            if (!silentFavorite) {
                setFileOperation(null);
                setFileProgress(null);
            }
            if (action === 'copy_to_local_favorites') {
                favoritesCoordinatorRef.current.endFileOperation(id);
                syncFavoritesFolderPendingCreate(directory);
                bumpFavoriteAddQueueRevision();
                void drainFavoriteAddQueue(directory);
            }
        });
}

async function refreshFolder(path: string) {
    const { fetchFavoriteOriginPaths } = queueBridgeRef.current;
    if (Date.now() < suppressFolderRefreshUntilRef.current) {
        return;
    }
    if (isDeferredParentFolderRefresh(path)) {
        return;
    }
    const id = requestId.current;
    const keptScroll = scrollTopRef.current;
    listingRescanRef.current = true;
    folderListingBusyRef.current = true;
    setFolderListingBusy(true);
    beginFolderThumbProgress(id);
    seedFolderThumbProgress(id, viewRef.current.images);
    try {
        const next = await browseDirectory(path, id);
        if (
            requestId.current !== id ||
            !viewRef.current.path ||
            pathKey(viewRef.current.path) !== pathKey(path)
        ) {
            return;
        }
        const open =
            viewerIndexRef.current !== null
                ? orderedRef.current[viewerIndexRef.current]
                : undefined;
        const previous = viewRef.current.images;
        const previousByKey = new Map(
            previous.map((file) => [pathKey(file.path), file]),
        );
        const mergedImages = next.images.map((file) => {
            const old = previousByKey.get(pathKey(file.path));
            if (
                old &&
                old.size === file.size &&
                old.modifiedAt === file.modifiedAt
            ) {
                return old;
            }
            return file;
        });
        retainUnchanged(
            previous,
            mergedImages,
            metaRef.current,
            thumbsRef.current,
            failedRef.current,
        );
        setMetaVersion((value) => value + 1);
        setThumbVersion((value) => value + 1);
        setFailedVersion((value) => value + 1);
        setView(withLocalizedDirectory({ ...next, images: mergedImages }));
        seedFolderThumbProgress(id, mergedImages);
        if (keptScroll > 0) {
            scrollRestoreToken.current += 1;
            setScrollRestore({
                token: scrollRestoreToken.current,
                top: keptScroll,
            });
        }
        if (open) {
            const nextOrdered = sortPhotos(
                next.images,
                gallerySortRef.current,
            );
            const exact = nextOrdered.findIndex(
                (file) => pathKey(file.path) === pathKey(open.path),
            );
            if (exact >= 0) {
                setViewerIndex(exact);
            } else {
                const removed = new Set(
                    orderedRef.current
                        .map((file) => pathKey(file.path))
                        .filter(
                            (item) =>
                                !next.images.some(
                                    (file) => pathKey(file.path) === item,
                                ),
                        ),
                );
                const neighbor = viewerIndexAfterRemoval(
                    orderedRef.current.map((file) => pathKey(file.path)),
                    viewerIndexRef.current,
                    removed,
                );
                setViewerIndex(
                    neighbor === null
                        ? null
                        : Math.min(
                              neighbor,
                              Math.max(0, nextOrdered.length - 1),
                          ),
                );
            }
        }
        const sorted = sortPhotos(next.images, gallerySortRef.current);
        const nextPaths = sorted.map((file) => file.path);
        const changed = !samePathList(indexedPathsRef.current, nextPaths);
        if (changed && next.path) {
            indexedPathsRef.current = nextPaths;
            await startIndexing(next.path, sorted, id);
            reportGeometryRange(sorted.length);
            if (
                open &&
                next.images.some(
                    (file) => pathKey(file.path) === pathKey(open.path),
                )
            ) {
                await invoke('set_viewer', { path: open.path });
            }
        }
        if (next.path && next.serviceRole !== 'favorites') {
            void fetchFavoriteOriginPaths(next.path);
        }
    } catch (error: unknown) {
        if (
            requestId.current !== id ||
            !viewRef.current.path ||
            pathKey(viewRef.current.path) !== pathKey(path)
        ) {
            return;
        }
        const parent = viewRef.current.parent;
        if (parent && browseErrorLooksLikeMissingFolder(error)) {
            void loadImplRef.current(parent, true);
            return;
        }
        setFileNotice({
            tone: 'failed',
            text: formatInvokeError(error),
            details: [],
        });
    } finally {
        if (requestId.current === id) {
            listingRescanRef.current = false;
            folderListingBusyRef.current = false;
            setFolderListingBusy(false);
            syncFolderThumbnailsPending();
        }
    }
}

async function restoreFiles(files: ImageFile[]) {
    for (const file of files) {
        const key = pathKey(file.path);
        markBusy([key], true);
        try {
            const restoredResult = await invoke<RestoreTrashResult>(
                'restore_local_trash',
                {
                    path: file.path,
                    mode: 'parent',
                    chosenDirectory: null,
                },
            );
            applyRemovedServiceFolder(restoredResult.removedServiceFolder);
            const removed = new Set([key]);
            setView((current) => ({
                ...current,
                images: current.images.filter(
                    (item) => pathKey(item.path) !== key,
                ),
            }));
            if (viewerIndexRef.current !== null) {
                setViewerIndex(
                    viewerIndexAfterRemoval(
                        orderedRef.current.map((item) =>
                            pathKey(item.path),
                        ),
                        viewerIndexRef.current,
                        removed,
                    ),
                );
            }
        } catch (error: unknown) {
            const message =
                formatInvokeError(error);
            markBusy([key], false);
            if (message === 'name_taken' || message === 'origin_missing') {
                setRestorePrompt({ file, code: message });
            } else {
                setFileNotice({
                    tone: 'failed',
                    text: message,
                    details: [],
                });
            }
            return;
        }
        markBusy([key], false);
    }
}

function markBusy(paths: string[], busy: boolean) {
    setBusyPaths((current) => {
        const next = new Set(current);
        for (const item of paths) {
            if (busy) {
                next.add(item);
            } else {
                next.delete(item);
            }
        }
        return next;
    });
}

function isDeferredParentFolderRefresh(path: string): boolean {
    const hide = optimisticFavoritesFolderHideRef.current;
    const gate = unfavoriteGateRef.current;
    if (!hide || !gate.busy || hide.operationId !== gate.sessionId) {
        return false;
    }
    return pathKey(path) === pathKey(hide.parentDirectory);
}

async function recycleTrashFile(file: ImageFile) {
    const key = pathKey(file.path);
    if (busyPaths.has(key)) {
        return;
    }
    markBusy([key], true);
    try {
        const result = await recycleLocalTrashFile(file.path);
        applyRemovedServiceFolder(result.removedServiceFolder);
        const removed = new Set([key]);
        setView((current) => ({
            ...current,
            images: current.images.filter(
                (item) => pathKey(item.path) !== key,
            ),
        }));
        if (viewerIndexRef.current !== null) {
            setViewerIndex(
                viewerIndexAfterRemoval(
                    orderedRef.current.map((item) => pathKey(item.path)),
                    viewerIndexRef.current,
                    removed,
                ),
            );
        }
        setFileNotice({
            tone: 'ok',
            text: t('trash.recycledToWindows'),
            details: [],
        });
    } catch (error: unknown) {
        setFileNotice({
            tone: 'failed',
            text: formatInvokeError(error),
            details: [],
        });
    } finally {
        markBusy([key], false);
    }
}

async function restoreFile(
    file: ImageFile,
    mode: 'renamed' | 'chosen' | 'parent' = 'parent',
    chosenDirectory?: string,
) {
    const key = pathKey(file.path);
    if (busyPaths.has(key)) {
        return;
    }
    markBusy([key], true);
    try {
        const restoredResult = await invoke<RestoreTrashResult>(
            'restore_local_trash',
            {
                path: file.path,
                mode,
                chosenDirectory: chosenDirectory ?? null,
            },
        );
        applyRemovedServiceFolder(restoredResult.removedServiceFolder);
        const removed = new Set([key]);
        setView((current) => ({
            ...current,
            images: current.images.filter(
                (item) => pathKey(item.path) !== key,
            ),
        }));
        if (viewerIndexRef.current !== null) {
            setViewerIndex(
                viewerIndexAfterRemoval(
                    orderedRef.current.map((item) => pathKey(item.path)),
                    viewerIndexRef.current,
                    removed,
                ),
            );
        }
        setRestorePrompt(null);
    } catch (error: unknown) {
        const message =
            formatInvokeError(error);
        if (message === 'name_taken' || message === 'origin_missing') {
            setRestorePrompt({ file, code: message });
        } else {
            setFileNotice({ tone: 'failed', text: message, details: [] });
        }
    } finally {
        markBusy([key], false);
    }
}

    return {
        currentTargets,
        runFileAction,
        refreshFolder,
        restoreFiles,
        markBusy,
        recycleTrashFile,
        restoreFile,
    };
}
