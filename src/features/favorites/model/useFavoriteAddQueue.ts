import { invoke } from '@tauri-apps/api/core';
import {
    type Dispatch,
    type MutableRefObject,
    type SetStateAction,
} from 'react';
import type { ServiceRole } from '../../../entities/folder/serviceFolder.ts';
import type {
    DirectoryView,
    FolderShortcut,
} from '../../../entities/folder/types.ts';
import type { ImageFile } from '../../../entities/image/types.ts';
import { cleanupEmptyServiceFolder } from '../../folder/lib/folderMenu.ts';
import {
    batchAddNoticeToneAfterDiskTruth,
    classifyAttemptedFavoriteAddsAgainstDisk,
    refetchFavoriteOriginPathsAfterIpcFailure,
} from '../lib/favoritesDiskTruthAfterIpc.ts';
import { shouldAttemptEmptyFavoritesCleanup } from '../lib/favoritesEmptyFolderAfterAdds.ts';
import { predictFavoritesServiceFolderPath } from '../lib/favoritesFolderVisibility.ts';
import {
    createFavoritesOperationCoordinator,
    isTemporaryFilesystemConflictMessage,
    type FavoriteAddDrainResult,
    type FavoriteAddExecutorResult,
    type FavoriteAddIntent,
} from '../lib/favoritesOperationCoordinator.ts';
import {
    consumeFavoriteAddQueueWait,
    noteFavoriteAddQueued,
    startFavoritePerfSession,
    sumFileBytes,
} from '../lib/favoritePerfDiag.ts';
import {
    applyFavoriteOverlayPendingBatch,
    clearFavoriteOverlayForOperation,
    clearFavoriteOverlayIfGeneration,
    favoriteDisplayOn,
    isFavoriteOverlayBlockingAdd,
    isFavoriteOverlayPending,
    nextFavoriteOverlayGeneration,
    rollbackIndeterminateFavoriteOverlay,
    type FavoriteOverlayMap,
} from '../lib/favoriteOptimisticOverlay.ts';
import {
    beginFavoritePathsFetch,
    bumpFavoritePathsConfirmedRevision,
    favoriteNeedsReviewNotice,
    needsFavoritePathsResyncAfterStaleReject,
    resolveFavoritePathsFetch,
    type FavoritePathsSyncCounters,
} from '../lib/favoritePathsServerSync.ts';
import {
    filterMassUnfavoriteStarOverlayEntries,
    isFavoriteAddIntentExecuting,
} from '../lib/favoriteReaddGuards.ts';
import type { FavoritesServiceFolderHideOverlay } from '../lib/favoriteMassUnfavoriteOptimistic.ts';
import { mapRemovalToUiRoute } from '../lib/mapRemovalToUiRoute.ts';
import type { BatchUnfavoriteConfirmLine } from '../../selection/lib/removeFavoritesBatch.ts';
import {
    pathKey,
    removePathsFromSelection,
    type SelectionState,
} from '../../selection/lib/selection.ts';
import {
    beginUnfavorite,
    canStartUnfavorite,
    markUnfavoriteConfirmPending,
    type UnfavoriteGate,
} from '../../selection/lib/unfavoriteGate.ts';
import {
    favoritesNeedsReviewNotice,
    favoritesPartialSuccessNotice,
    fileOperationIsCopyToFavoritesInDirectory,
    operationId,
    operationNotice,
    summarize,
    type FileAction,
    type FileOperationProgress,
    type FileOperationResult,
    type FileOperationState,
    type OperationNotice,
    type RemoveFavoriteConfirmKind,
    type RemoveFavoriteCopyResult,
    type ServiceFolderLocation,
} from '../../selection/lib/fileOperation.ts';
import { formatInvokeError } from '../../../shared/i18n/index.ts';

export type UseFavoriteAddQueueInput = {
    setFavoriteAddQueueRevision: Dispatch<SetStateAction<number>>;
    favoritesCoordinatorRef: MutableRefObject<
        ReturnType<typeof createFavoritesOperationCoordinator>
    >;
    viewRef: MutableRefObject<DirectoryView>;
    orderedRef: MutableRefObject<readonly ImageFile[]>;
    favoriteOverlayGenerationsRef: MutableRefObject<Map<string, number>>;
    favoriteOverlayRef: MutableRefObject<FavoriteOverlayMap>;
    setFavoritePaths: Dispatch<SetStateAction<ReadonlySet<string>>>;
    setFavoriteOverlay: Dispatch<SetStateAction<FavoriteOverlayMap>>;
    fileOperationRef: MutableRefObject<FileOperationState | null>;
    setFileOperation: Dispatch<SetStateAction<FileOperationState | null>>;
    setFileProgress: Dispatch<SetStateAction<FileOperationProgress | null>>;
    setFileNotice: Dispatch<SetStateAction<OperationNotice | null>>;
    optimisticFavoritesFolderHideRef: MutableRefObject<FavoritesServiceFolderHideOverlay | null>;
    favoritePathsSyncRef: MutableRefObject<FavoritePathsSyncCounters>;
    inFavorites: boolean;
    favoritePaths: ReadonlySet<string>;
    inTrash: boolean;
    busyPaths: ReadonlySet<string>;
    unfavoritePromptRef: MutableRefObject<
        | { mode: 'single'; file: ImageFile; kind: RemoveFavoriteConfirmKind }
        | {
              mode: 'batch';
              files: ImageFile[];
              confirmLines: BatchUnfavoriteConfirmLine[];
              sessionPath: string;
              parentDirectory: string | null;
          }
        | null
    >;
    backgroundUnfavoriteRef: MutableRefObject<boolean>;
    unfavoriteGateRef: MutableRefObject<UnfavoriteGate>;
    lockedUnfavoritePathsRef: MutableRefObject<Set<string>>;
    setSelection: Dispatch<SetStateAction<SelectionState>>;
    directoryKey: string | null;
    setUnfavoriteGate: (next: UnfavoriteGate) => void;
    setFavoriteMissingOrigin: (
        value: { file: ImageFile; flightToken: string } | null,
    ) => void;
    setFavoriteTrashUnfavorite: (file: ImageFile | null) => void;
    setUnfavoritePrompt: (value: {
        mode: 'single';
        file: ImageFile;
        kind: RemoveFavoriteConfirmKind;
    }) => void;
    syncFavoritesFolderPendingCreate: (
        parentDirectory: string | null,
        folders?: readonly FolderShortcut[],
    ) => void;
    addServiceFolderToView: (folderPath: string, role: ServiceRole) => void;
    applyRemovedServiceFolder: (removed?: ServiceFolderLocation | null) => void;
    viewerShowsFile: (file: ImageFile) => boolean;
    runFileAction: (
        action: FileAction,
        files: ImageFile[],
        confirmed?: boolean,
    ) => void;
    markBusy: (paths: string[], busy: boolean) => void;
    applyUnfavoriteResult: (
        file: ImageFile,
        removal: RemoveFavoriteCopyResult,
    ) => void;
};

export function useFavoriteAddQueue(input: UseFavoriteAddQueueInput) {
    const {
        setFavoriteAddQueueRevision,
        favoritesCoordinatorRef,
        viewRef,
        orderedRef,
        favoriteOverlayGenerationsRef,
        favoriteOverlayRef,
        setFavoritePaths,
        setFavoriteOverlay,
        fileOperationRef,
        setFileOperation,
        setFileProgress,
        setFileNotice,
        optimisticFavoritesFolderHideRef,
        favoritePathsSyncRef,
        inFavorites,
        favoritePaths,
        inTrash,
        busyPaths,
        unfavoritePromptRef,
        backgroundUnfavoriteRef,
        unfavoriteGateRef,
        lockedUnfavoritePathsRef,
        setSelection,
        directoryKey,
        setUnfavoriteGate,
        setFavoriteMissingOrigin,
        setFavoriteTrashUnfavorite,
        setUnfavoritePrompt,
        syncFavoritesFolderPendingCreate,
        addServiceFolderToView,
        applyRemovedServiceFolder,
        viewerShowsFile,
        runFileAction,
        markBusy,
        applyUnfavoriteResult,
    } = input;

    function bumpFavoriteAddQueueRevision() {
        setFavoriteAddQueueRevision((value) => value + 1);
    }

    function startFavoriteStarOverlay(
        key: string,
        desired: boolean,
        opId: string,
    ): number {
        const generations = commitFavoriteStarOverlayBatch([
            { key, desired, operationId: opId },
        ]);
        return generations.get(key) ?? 0;
    }

    async function coordinatorFinishFilesystemSession(sessionId: string) {
        const scope =
            favoritesCoordinatorRef.current.endMassUnfavorite(sessionId);
        if (scope) {
            await drainFavoriteAddQueue(scope);
            syncFavoritesFolderPendingCreate(
                viewRef.current.path &&
                    viewRef.current.serviceRole !== 'favorites'
                    ? viewRef.current.path
                    : scope,
            );
            bumpFavoriteAddQueueRevision();
        }
    }

    function resolveImageFileForIntent(photoKey: string): ImageFile | null {
        const key = pathKey(photoKey);
        const fromView = viewRef.current.images.find(
            (file) => pathKey(file.path) === key,
        );
        if (fromView) {
            return fromView;
        }
        const fromOrdered = orderedRef.current.find(
            (file) => pathKey(file.path) === key,
        );
        return fromOrdered ?? null;
    }

    function resolveQueuedFavoriteAddGeneration(
        intent: FavoriteAddIntent,
    ): number | undefined {
        let generation = favoriteOverlayGenerationsRef.current.get(
            intent.photoKey,
        );
        if (
            generation === undefined &&
            !isFavoriteOverlayPending(
                favoriteOverlayRef.current,
                intent.photoKey,
            )
        ) {
            generation = startFavoriteStarOverlay(
                intent.photoKey,
                true,
                intent.overlayOperationId,
            );
        }
        if (generation === undefined) {
            const entry = favoriteOverlayRef.current.get(intent.photoKey);
            generation = entry?.generation ?? 0;
        }
        return generation;
    }

    function favoriteOutcomeToExecutorResult(
        status: string,
        errorCode?: string | null,
    ): FavoriteAddExecutorResult {
        if (status === 'copied' || status === 'already_exists') {
            if (
                errorCode === 'favorite_link' ||
                errorCode === 'needs_reconciliation' ||
                errorCode === 'ST_NEEDS_RECONCILIATION'
            ) {
                return 'failed';
            }
            return 'completed';
        }
        if (status === 'cancelled') {
            return 'skipped';
        }
        return 'failed';
    }

    async function applyQueuedFavoriteAddIpcSuccess(
        result: FileOperationResult,
        entries: ReadonlyArray<{
            intent: FavoriteAddIntent;
            file: ImageFile;
            generation: number;
        }>,
    ): Promise<Record<string, FavoriteAddExecutorResult>> {
        const directory = entries[0]?.intent.albumDirectory ?? result.directory;
        const results: Record<string, FavoriteAddExecutorResult> = {};
        if (
            !viewRef.current.path ||
            pathKey(viewRef.current.path) !== pathKey(result.directory)
        ) {
            for (const entry of entries) {
                rollbackFavoriteStarOverlay(
                    entry.intent.photoKey,
                    entry.generation,
                );
                results[entry.intent.photoKey] = 'skipped';
            }
            return results;
        }
        if (result.destinationFolder && result.destinationRole) {
            const destKey = pathKey(result.destinationFolder);
            const missing = !viewRef.current.folders.some(
                (folder) => pathKey(folder.path) === destKey,
            );
            if (result.destinationCreated || missing) {
                addServiceFolderToView(
                    result.destinationFolder,
                    result.destinationRole,
                );
            }
        }
        const journalIncompleteOutcomes = result.outcomes.filter(
            (item) =>
                (item.status === 'copied' ||
                    item.status === 'already_exists') &&
                (item.errorCode === 'favorite_link' ||
                    item.errorCode === 'needs_reconciliation' ||
                    item.errorCode === 'ST_NEEDS_RECONCILIATION'),
        );
        const journalIncomplete = journalIncompleteOutcomes.length > 0;
        const marked: string[] = [];
        for (const item of result.outcomes) {
            const key = pathKey(item.sourcePath);
            const executorResult = favoriteOutcomeToExecutorResult(
                item.status,
                item.errorCode,
            );
            results[key] = executorResult;
            if (executorResult === 'completed') {
                marked.push(key);
            }
        }
        for (const entry of entries) {
            const key = pathKey(entry.intent.photoKey);
            if (results[key] === undefined) {
                results[key] = 'failed';
            }
            results[entry.intent.photoKey] = results[key];
        }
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
            for (const entry of entries) {
                const key = pathKey(entry.intent.photoKey);
                const item = result.outcomes.find(
                    (row) => pathKey(row.sourcePath) === key,
                );
                if (!item) {
                    continue;
                }
                const executorResult = results[key];
                if (
                    executorResult === 'completed' ||
                    executorResult === 'failed' ||
                    executorResult === 'skipped'
                ) {
                    rollbackFavoriteStarOverlay(key, entry.generation);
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
        } else if (summary.failed > 0) {
            setFileNotice(
                operationNotice('copy_to_local_favorites', summary),
            );
        }
        return results;
    }

    async function executeQueuedFavoriteAddDrain(
        intents: readonly FavoriteAddIntent[],
    ): Promise<FavoriteAddDrainResult> {
        if (intents.length === 0) {
            return { kind: 'ok', results: {} };
        }
        const directory = intents[0].albumDirectory;
        if (
            favoritesCoordinatorRef.current.conflictForDirectory(directory)
                .status === 'busy'
        ) {
            const busyResults: Record<string, FavoriteAddExecutorResult> = {};
            for (const intent of intents) {
                busyResults[intent.photoKey] = 'retry_conflict';
            }
            return { kind: 'ok', results: busyResults };
        }
        const entries: {
            intent: FavoriteAddIntent;
            file: ImageFile;
            generation: number;
        }[] = [];
        const skipped: Record<string, FavoriteAddExecutorResult> = {};
        for (const intent of intents) {
            const live = favoritesCoordinatorRef.current.getIntent(
                intent.photoKey,
            );
            if (!live?.desired) {
                skipped[intent.photoKey] = 'skipped';
                continue;
            }
            const file = resolveImageFileForIntent(intent.photoKey);
            if (!file) {
                skipped[intent.photoKey] = 'skipped';
                continue;
            }
            const generation = resolveQueuedFavoriteAddGeneration(intent);
            if (generation === undefined) {
                skipped[intent.photoKey] = 'skipped';
                continue;
            }
            entries.push({ intent, file, generation });
        }
        if (entries.length === 0) {
            return { kind: 'ok', results: skipped };
        }
        const batchOperationId = operationId();
        let queueWaitMs = 0;
        for (const entry of entries) {
            queueWaitMs = Math.max(
                queueWaitMs,
                consumeFavoriteAddQueueWait(entry.intent.photoKey),
            );
        }
        const favoritePerf = startFavoritePerfSession({
            operationId: batchOperationId,
            fileCount: entries.length,
            bytesTotal: sumFileBytes(entries.map((entry) => entry.file)),
            channel: 'queued',
            queueWaitMs,
        });
        favoritesCoordinatorRef.current.beginFileOperation({
            operationId: batchOperationId,
            albumDirectory: directory,
        });
        fileOperationRef.current = {
            id: batchOperationId,
            action: 'copy_to_local_favorites',
            directory,
        };
        setFileOperation({
            id: batchOperationId,
            action: 'copy_to_local_favorites',
            directory,
        });
        setFileProgress(null);
        setFileNotice(null);
        try {
            favoritePerf.markIpcStart();
            const result = await invoke<FileOperationResult>(
                'run_file_operation',
                {
                    operationId: batchOperationId,
                    currentDirectory: directory,
                    action: 'copy_to_local_favorites',
                    paths: entries.map((entry) => entry.file.path),
                },
            );
            favoritePerf.markIpcEnd();
            const applied = await applyQueuedFavoriteAddIpcSuccess(
                result,
                entries,
            );
            const merged = { ...skipped, ...applied };
            const summary = summarize(result.outcomes);
            const outcome =
                summary.failed > 0 &&
                summary.copied + summary.alreadyExists > 0
                    ? 'partial'
                    : summary.failed > 0
                      ? 'failed'
                      : 'completed';
            favoritePerf.finish(outcome);
            return { kind: 'ok', results: merged };
        } catch (error: unknown) {
            favoritePerf.markIpcEnd();
            const message = formatInvokeError(error);
            if (isTemporaryFilesystemConflictMessage(message)) {
                favoritePerf.finish('skipped');
                if (entries.length === 1) {
                    return {
                        kind: 'ok',
                        results: {
                            [entries[0].intent.photoKey]: 'retry_conflict',
                        },
                    };
                }
                return { kind: 'pre_start_conflict' };
            }
            const truth = await refetchFavoriteOriginPathsAfterIpcFailure({
                directory,
                fetchOriginPaths: (dir) =>
                    invoke<string[]>('favorite_origin_paths', {
                        directory: dir,
                    }),
                isDirectorySessionCurrent: () =>
                    !!viewRef.current.path &&
                    pathKey(viewRef.current.path) === pathKey(directory) &&
                    viewRef.current.serviceRole !== 'favorites',
            });
            const failedResults: Record<string, FavoriteAddExecutorResult> = {
                ...skipped,
            };
            if (truth.status === 'ok') {
                const classified = classifyAttemptedFavoriteAddsAgainstDisk(
                    entries.map((entry) => entry.file.path),
                    truth.originPaths,
                );
                const confirmed = new Set(
                    classified.confirmedOnDisk.map((path) => pathKey(path)),
                );
                for (const entry of entries) {
                    const key = entry.intent.photoKey;
                    if (confirmed.has(key)) {
                        noteFavoritePathsConfirmedLocalMutation();
                        setFavoritePaths((current) => {
                            const next = new Set(current);
                            next.add(key);
                            return next;
                        });
                        rollbackFavoriteStarOverlay(key, entry.generation);
                        failedResults[key] = 'completed';
                    } else {
                        rollbackFavoriteStarOverlay(key, entry.generation);
                        failedResults[key] = 'failed';
                    }
                }
                const tone = batchAddNoticeToneAfterDiskTruth({
                    attempted: entries.length,
                    confirmedOnDisk: classified.confirmedOnDisk.length,
                    diskTruthChecked: true,
                });
                if (tone === 'partial') {
                    setFileNotice(favoritesPartialSuccessNotice());
                } else if (tone === 'failed') {
                    setFileNotice({
                        tone: 'failed',
                        text: message,
                        details: [],
                    });
                }
            } else {
                for (const entry of entries) {
                    rollbackFavoriteStarOverlay(
                        entry.intent.photoKey,
                        entry.generation,
                    );
                    failedResults[entry.intent.photoKey] = 'failed';
                }
                setFileNotice({
                    tone: 'failed',
                    text: message,
                    details: [],
                });
            }
            favoritePerf.finish('failed');
            return { kind: 'ok', results: failedResults };
        } finally {
            if (fileOperationRef.current?.id === batchOperationId) {
                fileOperationRef.current = null;
            }
            setFileOperation(null);
            setFileProgress(null);
            favoritesCoordinatorRef.current.endFileOperation(batchOperationId);
            syncFavoritesFolderPendingCreate(directory);
            bumpFavoriteAddQueueRevision();
            void drainFavoriteAddQueue(directory);
        }
    }

    function resolveParentDirectoryForAlbumScope(
        albumScope: string,
    ): string | null {
        const current = viewRef.current.path;
        if (
            current &&
            viewRef.current.serviceRole !== 'favorites' &&
            pathKey(current).toLowerCase() === albumScope.toLowerCase()
        ) {
            return current;
        }
        return null;
    }

    async function tryCleanupEmptyFavoritesFolderAfterQueuedAdds(
        parentDirectory: string,
    ) {
        if (
            !shouldAttemptEmptyFavoritesCleanup({
                parentDirectory,
                serviceRole: viewRef.current.serviceRole,
                hasActiveAddIntents:
                    favoritesCoordinatorRef.current.hasActiveAddIntentsForDirectory(
                        parentDirectory,
                    ),
                copyToFavoritesInFlight: fileOperationIsCopyToFavoritesInDirectory(
                    fileOperationRef.current,
                    parentDirectory,
                ),
            })
        ) {
            return;
        }
        const folderPath = predictFavoritesServiceFolderPath(
            parentDirectory,
            optimisticFavoritesFolderHideRef.current,
        );
        const outcome = await cleanupEmptyServiceFolder(
            parentDirectory,
            folderPath,
        );
        if (outcome.status === 'removed' && outcome.location) {
            applyRemovedServiceFolder(outcome.location);
        }
        syncFavoritesFolderPendingCreate(parentDirectory);
        bumpFavoriteAddQueueRevision();
    }

    async function drainFavoriteAddQueue(albumScope: string) {
        await favoritesCoordinatorRef.current.drainQueuedAdds(
            albumScope,
            (intents) => executeQueuedFavoriteAddDrain(intents),
        );
        const parent = resolveParentDirectoryForAlbumScope(albumScope);
        if (parent) {
            await tryCleanupEmptyFavoritesFolderAfterQueuedAdds(parent);
        }
    }

    function tryQueueFavoriteAdds(
        files: readonly ImageFile[],
        directory: string,
    ): boolean {
        const favoriteCopyInFlight =
            fileOperationRef.current?.action === 'copy_to_local_favorites';
        if (
            favoritesCoordinatorRef.current.conflictForDirectory(directory)
                .status === 'free' &&
            !favoriteCopyInFlight
        ) {
            return false;
        }
        const overlayOperationId = operationId();
        const pendingBatch: {
            key: string;
            operationId: string;
            desired: boolean;
            generation: number;
        }[] = [];
        for (const file of files) {
            const key = pathKey(file.path);
            if (
                isFavoriteOverlayBlockingAdd(favoriteOverlayRef.current, key)
            ) {
                continue;
            }
            const generation = nextFavoriteOverlayGeneration(
                favoriteOverlayGenerationsRef.current,
                key,
            );
            favoriteOverlayGenerationsRef.current.set(key, generation);
            pendingBatch.push({
                key,
                operationId: overlayOperationId,
                desired: true,
                generation,
            });
            favoritesCoordinatorRef.current.upsertAddIntent({
                intentId: operationId(),
                photoKey: key,
                photoPath: file.path,
                albumDirectory: directory,
                overlayOperationId,
                desired: true,
            });
            noteFavoriteAddQueued(key);
        }
        if (pendingBatch.length === 0) {
            return false;
        }
        setFavoriteOverlay((current) =>
            applyFavoriteOverlayPendingBatch(current, pendingBatch),
        );
        syncFavoritesFolderPendingCreate(directory);
        bumpFavoriteAddQueueRevision();
        return true;
    }

    function cancelQueuedFavoriteAdd(key: string) {
        const intent = favoritesCoordinatorRef.current.getIntent(key);
        if (!intent || intent.status !== 'queued') {
            return false;
        }
        favoritesCoordinatorRef.current.upsertAddIntent({
            intentId: operationId(),
            photoKey: key,
            photoPath: intent.photoPath,
            albumDirectory: intent.albumDirectory,
            overlayOperationId: intent.overlayOperationId,
            desired: false,
        });
        setFavoriteOverlay((current) =>
            clearFavoriteOverlayForOperation(
                current,
                intent.overlayOperationId,
            ),
        );
        syncFavoritesFolderPendingCreate(intent.albumDirectory);
        bumpFavoriteAddQueueRevision();
        void tryCleanupEmptyFavoritesFolderAfterQueuedAdds(
            intent.albumDirectory,
        );
        return true;
    }

    function commitFavoriteStarOverlayBatch(
        entries: ReadonlyArray<{
            key: string;
            desired: boolean;
            operationId: string;
        }>,
    ): Map<string, number> {
        const generations = new Map<string, number>();
        const filtered = filterMassUnfavoriteStarOverlayEntries(
            favoriteOverlayRef.current,
            entries,
        );
        if (filtered.length === 0) {
            return generations;
        }
        const pendingBatch = filtered.map(({ key, desired, operationId }) => {
            const generation = nextFavoriteOverlayGeneration(
                favoriteOverlayGenerationsRef.current,
                key,
            );
            favoriteOverlayGenerationsRef.current.set(key, generation);
            generations.set(key, generation);
            return { key, operationId, desired, generation };
        });
        setFavoriteOverlay((current) =>
            applyFavoriteOverlayPendingBatch(current, pendingBatch),
        );
        return generations;
    }

    function favoritePathsApplyGuardState() {
        const path = viewRef.current.path;
        const role = viewRef.current.serviceRole;
        const counters = favoritePathsSyncRef.current;
        return {
            latestRequestId: counters.latestRequestId,
            revision: counters.revision,
            openDirectoryKey:
                path && role !== 'favorites' ? pathKey(path) : null,
        };
    }

    function noteFavoritePathsConfirmedLocalMutation() {
        bumpFavoritePathsConfirmedRevision(favoritePathsSyncRef.current);
    }

    function consumeFavoritePathsFetchResult(
        ticket: ReturnType<typeof beginFavoritePathsFetch>,
        paths: readonly string[],
    ) {
        const resolved = resolveFavoritePathsFetch(
            ticket,
            favoritePathsApplyGuardState(),
            paths,
            favoriteOverlayRef.current,
        );
        if (resolved.applied && resolved.confirmed) {
            setFavoritePaths(resolved.confirmed);
            return;
        }
        if (
            needsFavoritePathsResyncAfterStaleReject(
                ticket,
                favoritePathsApplyGuardState(),
            )
        ) {
            const directory = viewRef.current.path;
            if (directory && viewRef.current.serviceRole !== 'favorites') {
                void fetchFavoriteOriginPaths(directory);
            }
        }
    }

    function fetchFavoriteOriginPaths(directory: string) {
        const ticket = beginFavoritePathsFetch(
            favoritePathsSyncRef.current,
            directory,
        );
        return invoke<string[]>('favorite_origin_paths', { directory })
            .then((paths) => {
                consumeFavoritePathsFetchResult(ticket, paths);
            })
            .catch(() => {
                const state = favoritePathsApplyGuardState();
                const resolved = resolveFavoritePathsFetch(
                    ticket,
                    state,
                    [],
                    favoriteOverlayRef.current,
                );
                if (resolved.applied) {
                    setFavoritePaths(new Set());
                } else if (
                    needsFavoritePathsResyncAfterStaleReject(ticket, state)
                ) {
                    void fetchFavoriteOriginPaths(directory);
                }
            });
    }

    function rollbackFavoriteStarOverlay(key: string, generation: number) {
        setFavoriteOverlay((current) =>
            clearFavoriteOverlayIfGeneration(current, key, generation),
        );
        const live = favoriteOverlayRef.current.get(key);
        if (!live || live.generation === generation) {
            favoriteOverlayGenerationsRef.current.delete(key);
        }
    }

    async function copyToFavoritesFromViewer(file: ImageFile) {
        const key = pathKey(file.path);
        const directory = viewRef.current.path;
        if (
            !directory ||
            viewRef.current.serviceRole ||
            inTrash ||
            busyPaths.has(key) ||
            isFavoriteOverlayBlockingAdd(favoriteOverlayRef.current, key)
        ) {
            return;
        }
        if (fileOperationRef.current) {
            tryQueueFavoriteAdds([file], directory);
            return;
        }
        if (tryQueueFavoriteAdds([file], directory)) {
            return;
        }
        syncFavoritesFolderPendingCreate(directory);
        bumpFavoriteAddQueueRevision();
        markBusy([key], true);
        const id = operationId();
        const overlayGeneration = startFavoriteStarOverlay(key, true, id);
        try {
            const result = await invoke<FileOperationResult>(
                'run_file_operation',
                {
                    operationId: id,
                    currentDirectory: directory,
                    action: 'copy_to_local_favorites',
                    paths: [file.path],
                },
            );
            if (
                !viewRef.current.path ||
                pathKey(viewRef.current.path) !== pathKey(result.directory)
            ) {
                rollbackFavoriteStarOverlay(key, overlayGeneration);
                return;
            }
            if (result.destinationFolder && result.destinationRole) {
                const destKey = pathKey(result.destinationFolder);
                const missing = !viewRef.current.folders.some(
                    (folder) => pathKey(folder.path) === destKey,
                );
                if (result.destinationCreated || missing) {
                    addServiceFolderToView(
                        result.destinationFolder,
                        result.destinationRole,
                    );
                }
            }
            const summary = summarize(result.outcomes);
            const markedFavorite =
                summary.copied > 0 || summary.alreadyExists > 0;
            if (markedFavorite) {
                noteFavoritePathsConfirmedLocalMutation();
                setFavoritePaths((current) => {
                    const next = new Set(current);
                    next.add(key);
                    return next;
                });
                rollbackFavoriteStarOverlay(key, overlayGeneration);
            } else if (summary.failed > 0) {
                rollbackFavoriteStarOverlay(key, overlayGeneration);
                setFileNotice(
                    operationNotice('copy_to_local_favorites', summary),
                );
            } else {
                rollbackFavoriteStarOverlay(key, overlayGeneration);
            }
        } catch (error: unknown) {
            rollbackFavoriteStarOverlay(key, overlayGeneration);
            setFileNotice({
                tone: 'failed',
                text: formatInvokeError(error),
                details: [],
            });
        } finally {
            markBusy([key], false);
            syncFavoritesFolderPendingCreate(directory);
            bumpFavoriteAddQueueRevision();
            void drainFavoriteAddQueue(directory);
        }
    }

    function starOnFromQueuedAddOnly(key: string): boolean {
        if (inFavorites || favoritePaths.has(key)) {
            return false;
        }
        const intent = favoritesCoordinatorRef.current.getIntent(key);
        return intent?.status === 'queued' && intent.desired;
    }

    async function toggleFavoriteFile(file: ImageFile, confirmed = false) {
        const key = pathKey(file.path);
        const active = favoriteDisplayOn(
            key,
            favoritePaths,
            favoriteOverlayRef.current,
            inFavorites,
        );
        if (
            inTrash ||
            busyPaths.has(key) ||
            !viewRef.current.path ||
            fileOperationRef.current ||
            lockedUnfavoritePathsRef.current.has(key) ||
            (!active &&
                isFavoriteOverlayBlockingAdd(favoriteOverlayRef.current, key))
        ) {
            return;
        }
        if (!active) {
            if (viewerShowsFile(file)) {
                void copyToFavoritesFromViewer(file);
            } else {
                runFileAction('copy_to_local_favorites', [file]);
            }
            return;
        }
        if (
            isFavoriteAddIntentExecuting(
                favoritesCoordinatorRef.current.snapshotIntents(),
                key,
            )
        ) {
            return;
        }
        if (starOnFromQueuedAddOnly(key) && cancelQueuedFavoriteAdd(key)) {
            return;
        }
        if (confirmed) {
            const prompt = unfavoritePromptRef.current;
            if (
                !prompt ||
                prompt.mode !== 'single' ||
                pathKey(prompt.file.path) !== key
            ) {
                return;
            }
        } else if (backgroundUnfavoriteRef.current) {
            return;
        } else if (!canStartUnfavorite(unfavoriteGateRef.current)) {
            // T037: любой in-flight / confirmPending блокирует новый старт.
            return;
        }
        const queuedIntent = favoritesCoordinatorRef.current.getIntent(key);
        if (queuedIntent) {
            favoritesCoordinatorRef.current.upsertAddIntent({
                intentId: operationId(),
                photoKey: key,
                photoPath: file.path,
                albumDirectory: viewRef.current.path,
                overlayOperationId: queuedIntent.overlayOperationId,
                desired: false,
            });
        }
        const removeOpId = operationId();
        const overlayGeneration = startFavoriteStarOverlay(
            key,
            false,
            removeOpId,
        );
        setSelection((current) =>
            removePathsFromSelection(current, directoryKey, new Set([key])),
        );
        lockedUnfavoritePathsRef.current.add(key);
        markBusy([key], true);
        try {
            const removal = await invoke<RemoveFavoriteCopyResult>(
                'remove_favorite_copy',
                {
                    path: file.path,
                    confirmed,
                },
            );
            if (removal.status === 'needs_confirm') {
                rollbackFavoriteStarOverlay(key, overlayGeneration);
                if (confirmed) {
                    setFileNotice({
                        tone: 'failed',
                        text: 'Требуется подтверждение',
                        details: [],
                    });
                    return;
                }
                const kind = removal.confirmKind ?? 'unknown_origin';
                const uiRoute = mapRemovalToUiRoute({
                    status: removal.status,
                    confirmKind: kind,
                    fr11Required: removal.fr11Required,
                });
                if (uiRoute === 'fr11') {
                    const flightToken = operationId();
                    setUnfavoriteGate(
                        markUnfavoriteConfirmPending(
                            beginUnfavorite(flightToken),
                        ),
                    );
                    setFavoriteMissingOrigin({ file, flightToken });
                    return;
                }
                if (uiRoute === 'originInTrash') {
                    setFavoriteTrashUnfavorite(file);
                    return;
                }
                setUnfavoritePrompt({ mode: 'single', file, kind });
                return;
            }
            applyUnfavoriteResult(file, removal);
            rollbackFavoriteStarOverlay(key, overlayGeneration);
        } catch (error: unknown) {
            rollbackFavoriteStarOverlay(key, overlayGeneration);
            setFileNotice({
                tone: 'failed',
                text: formatInvokeError(error),
                details: [],
            });
        } finally {
            lockedUnfavoritePathsRef.current.delete(key);
            markBusy([key], false);
        }
    }

    return {
        bumpFavoriteAddQueueRevision,
        startFavoriteStarOverlay,
        coordinatorFinishFilesystemSession,
        tryCleanupEmptyFavoritesFolderAfterQueuedAdds,
        drainFavoriteAddQueue,
        tryQueueFavoriteAdds,
        commitFavoriteStarOverlayBatch,
        favoritePathsApplyGuardState,
        noteFavoritePathsConfirmedLocalMutation,
        consumeFavoritePathsFetchResult,
        fetchFavoriteOriginPaths,
        rollbackFavoriteStarOverlay,
        toggleFavoriteFile,
    };
}
