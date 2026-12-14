import { invoke } from '@tauri-apps/api/core';
import type { TFunction } from 'i18next';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { ImageFile } from '../../../entities/image/types.ts';
import { selectFolder } from '../../select-folder/lib/selectFolder.ts';
import {
    batchUnfavoriteConfirmLines,
    type BatchUnfavoriteConfirmLine,
    type MassTrashUnfavoriteCounts,
    type UnfavoriteBatchItemResult,
} from '../../selection/lib/removeFavoritesBatch.ts';
import {
    operationId,
    type FavoriteBatchPathResult,
    type OperationNotice,
    type RemoveFavoriteConfirmKind,
    type RemoveFavoriteCopyResult,
} from '../../selection/lib/fileOperation.ts';
import {
    beginUnfavoriteConfirmPass,
    canResolveUnfavoriteConfirm,
    endUnfavorite,
    markUnfavoriteConfirmPending,
    type UnfavoriteGate,
} from '../../selection/lib/unfavoriteGate.ts';
import { pathKey } from '../../selection/lib/selection.ts';
import { formatInvokeError } from '../../../shared/i18n/index.ts';

export type MassUnfavoriteBatch = {
    sessionId: string;
    sessionPath: string;
    parentDirectory: string | null;
    readyFiles: ImageFile[];
    trashFiles: ImageFile[];
    fr11Files: ImageFile[];
    confirmFiles: ImageFile[];
    priorResults: UnfavoriteBatchItemResult[];
    trashResolution?: 'recycle_copy' | 'restore_origin';
    fr11Resolved: {
        file: ImageFile;
        resolution:
            | 'return_to_source'
            | 'keep_copy'
            | 'recycle_copy'
            | `choose_folder:${string}`;
    }[];
};

type FavoriteMissingOrigin = {
    file: ImageFile;
    flightToken: string;
};

type UnfavoritePrompt =
    | { mode: 'single'; file: ImageFile; kind: RemoveFavoriteConfirmKind }
    | {
          mode: 'batch';
          files: ImageFile[];
          confirmLines: BatchUnfavoriteConfirmLine[];
          sessionPath: string;
          parentDirectory: string | null;
      }
    | null;

export type MassUnfavoriteDialogDeps = {
    unfavoriteBatchRef: MutableRefObject<MassUnfavoriteBatch | null>;
    unfavoriteGateRef: MutableRefObject<UnfavoriteGate>;
    lockedUnfavoritePathsRef: MutableRefObject<Set<string>>;
    favoriteMissingOrigin: FavoriteMissingOrigin | null;
    setUnfavoriteGate: (next: UnfavoriteGate) => void;
    setFavoriteMissingOrigin: Dispatch<SetStateAction<FavoriteMissingOrigin | null>>;
    setUnfavoritePrompt: Dispatch<SetStateAction<UnfavoritePrompt>>;
    setMassTrashUnfavoriteOpen: Dispatch<SetStateAction<boolean>>;
    setFileNotice: Dispatch<SetStateAction<OperationNotice | null>>;
    setFavoriteTrashUnfavorite: Dispatch<SetStateAction<ImageFile | null>>;
    setMassTrashBatchCounts: Dispatch<
        SetStateAction<MassTrashUnfavoriteCounts | null>
    >;
    releaseUnfavoriteGate: (reason?: string) => void;
    rollbackMassUnfavoriteCopyOrigin: (copyPath: string) => void;
    restoreMassUnfavoriteCopyOriginOverlay: (
        copyPath: string,
        sessionId: string,
    ) => void;
    flushMassUnfavoriteBatchWork: (
        standardConfirmed?: readonly ImageFile[],
    ) => void;
    applyUnfavoriteResult: (
        file: ImageFile,
        removal: RemoveFavoriteCopyResult,
    ) => void;
    markBusy: (paths: string[], busy: boolean) => void;
    startFavoriteStarOverlay: (
        key: string,
        desired: boolean,
        opId: string,
    ) => number;
    rollbackFavoriteStarOverlay: (key: string, generation: number) => void;
    t: TFunction;
};

/** Координация диалогов массового снятия избранного. Состояние остаётся на странице. */
export function useMassUnfavoriteDialogs(deps: MassUnfavoriteDialogDeps) {
    const {
        unfavoriteBatchRef,
        unfavoriteGateRef,
        lockedUnfavoritePathsRef,
        favoriteMissingOrigin,
        setUnfavoriteGate,
        setFavoriteMissingOrigin,
        setUnfavoritePrompt,
        setMassTrashUnfavoriteOpen,
        setMassTrashBatchCounts,
        setFileNotice,
        setFavoriteTrashUnfavorite,
        releaseUnfavoriteGate,
        rollbackMassUnfavoriteCopyOrigin,
        restoreMassUnfavoriteCopyOriginOverlay,
        flushMassUnfavoriteBatchWork,
        applyUnfavoriteResult,
        markBusy,
        startFavoriteStarOverlay,
        rollbackFavoriteStarOverlay,
        t,
    } = deps;

    /** Следующий файл FR-11 из очереди массового снятия избранного. */
    function openNextMassFr11Dialog(sessionId: string) {
        const pending = unfavoriteBatchRef.current;
        if (!pending || pending.sessionId !== sessionId) {
            return;
        }
        const next = pending.fr11Files[0];
        if (!next) {
            continueMassUnfavoriteAfterConfirms();
            return;
        }
        setUnfavoriteGate(
            markUnfavoriteConfirmPending({
                busy: true,
                sessionId,
                confirmPending: false,
                flightToken: sessionId,
            }),
        );
        setFavoriteMissingOrigin({ file: next, flightToken: sessionId });
    }

    function openMassStandardConfirmDialog(
        previews: readonly FavoriteBatchPathResult[],
    ) {
        const pending = unfavoriteBatchRef.current;
        if (!pending || pending.confirmFiles.length === 0) {
            continueMassUnfavoriteAfterConfirms();
            return;
        }
        const confirmLines: BatchUnfavoriteConfirmLine[] =
            batchUnfavoriteConfirmLines(pending.confirmFiles, previews);
        setUnfavoriteGate(
            markUnfavoriteConfirmPending(unfavoriteGateRef.current),
        );
        setUnfavoritePrompt({
            mode: 'batch',
            files: pending.confirmFiles,
            confirmLines,
            sessionPath: pending.sessionPath,
            parentDirectory: pending.parentDirectory,
        });
    }

    /** После корзины и FR-11: обычное подтверждение или единый фоновый проход. */
    function continueMassUnfavoriteAfterConfirms() {
        const pending = unfavoriteBatchRef.current;
        if (!pending) {
            releaseUnfavoriteGate();
            return;
        }
        if (pending.fr11Files.length > 0) {
            openNextMassFr11Dialog(pending.sessionId);
            return;
        }
        if (pending.confirmFiles.length > 0) {
            void invoke<FavoriteBatchPathResult[]>(
                'preview_remove_favorite_copies',
                { paths: pending.confirmFiles.map((file) => file.path) },
            )
                .then((previews) => {
                    if (
                        unfavoriteBatchRef.current?.sessionId !==
                        pending.sessionId
                    ) {
                        return;
                    }
                    openMassStandardConfirmDialog(previews);
                })
                .catch(() => {
                    if (
                        unfavoriteBatchRef.current?.sessionId !==
                        pending.sessionId
                    ) {
                        return;
                    }
                    openMassStandardConfirmDialog([]);
                });
            return;
        }
        flushMassUnfavoriteBatchWork();
    }

    function cancelMassTrashUnfavorite() {
        const pending = unfavoriteBatchRef.current;
        setMassTrashUnfavoriteOpen(false);
        setMassTrashBatchCounts(null);
        if (!pending) {
            releaseUnfavoriteGate();
            return;
        }
        for (const file of pending.trashFiles) {
            rollbackMassUnfavoriteCopyOrigin(file.path);
        }
        unfavoriteBatchRef.current = null;
        releaseUnfavoriteGate();
    }

    function confirmMassTrashUnfavorite(
        resolution: 'recycle_copy' | 'restore_origin',
    ) {
        const pending = unfavoriteBatchRef.current;
        setMassTrashUnfavoriteOpen(false);
        setMassTrashBatchCounts(null);
        if (!pending) {
            return;
        }
        const gate = unfavoriteGateRef.current;
        let nextGate = beginUnfavoriteConfirmPass(gate, pending.sessionId);
        if (
            !nextGate &&
            gate.busy &&
            gate.sessionId === pending.sessionId
        ) {
            nextGate = {
                busy: true,
                sessionId: pending.sessionId,
                confirmPending: false,
                flightToken: pending.sessionId,
            };
        }
        if (!nextGate) {
            setFileNotice({
                tone: 'failed',
                text: 'Не удалось продолжить снятие избранного. Повторите операцию.',
                details: [],
            });
            releaseUnfavoriteGate();
            return;
        }
        setUnfavoriteGate(nextGate);
        unfavoriteBatchRef.current = {
            ...pending,
            trashResolution: resolution,
        };
        continueMassUnfavoriteAfterConfirms();
    }

    async function confirmBatchUnfavorite(files: ImageFile[]) {
        const pending = unfavoriteBatchRef.current;
        if (!pending) {
            return;
        }
        const nextGate = beginUnfavoriteConfirmPass(
            unfavoriteGateRef.current,
            pending.sessionId,
        );
        if (!nextGate) {
            return;
        }
        setUnfavoriteGate(nextGate);
        for (const file of files) {
            restoreMassUnfavoriteCopyOriginOverlay(file.path, pending.sessionId);
        }
        unfavoriteBatchRef.current = {
            ...pending,
            confirmFiles: [],
        };
        flushMassUnfavoriteBatchWork(files);
    }

    function skipBatchUnfavorite(files: ImageFile[]) {
        const pending = unfavoriteBatchRef.current;
        if (!pending) {
            setUnfavoritePrompt(null);
            releaseUnfavoriteGate();
            return;
        }
        if (
            !beginUnfavoriteConfirmPass(
                unfavoriteGateRef.current,
                pending.sessionId,
            )
        ) {
            return;
        }
        const skipped: UnfavoriteBatchItemResult[] = files.map((file) => ({
            path: file.path,
            status: 'skipped',
        }));
        setUnfavoritePrompt(null);
        for (const file of files) {
            rollbackMassUnfavoriteCopyOrigin(file.path);
        }
        unfavoriteBatchRef.current = {
            ...pending,
            confirmFiles: [],
            priorResults: [...pending.priorResults, ...skipped],
        };
        flushMassUnfavoriteBatchWork();
    }

    async function resolveTrashUnfavorite(
        file: ImageFile,
        resolution: 'recycle_copy' | 'restore_origin',
    ) {
        setFavoriteTrashUnfavorite(null);
        const key = pathKey(file.path);
        const overlayGeneration = startFavoriteStarOverlay(key, false, operationId());
        lockedUnfavoritePathsRef.current.add(key);
        markBusy([key], true);
        try {
            const removal = await invoke<RemoveFavoriteCopyResult>(
                'remove_favorite_copy',
                {
                    path: file.path,
                    confirmed: true,
                    resolution,
                },
            );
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

    function cancelMissingOriginUnfavorite() {
        const pending = favoriteMissingOrigin;
        setFavoriteMissingOrigin(null);
        const batch = unfavoriteBatchRef.current;
        // Отмена одного FR-11 в массовом снятии — keep_copy для этого файла, очередь продолжается.
        if (
            pending &&
            batch &&
            batch.sessionId === pending.flightToken &&
            batch.fr11Files.some(
                (file) => pathKey(file.path) === pathKey(pending.file.path),
            )
        ) {
            if (
                !canResolveUnfavoriteConfirm(
                    unfavoriteGateRef.current,
                    pending.flightToken,
                )
            ) {
                return;
            }
            beginUnfavoriteConfirmPass(
                unfavoriteGateRef.current,
                pending.flightToken,
            );
            unfavoriteBatchRef.current = {
                ...batch,
                fr11Files: batch.fr11Files.filter(
                    (file) => pathKey(file.path) !== pathKey(pending.file.path),
                ),
                fr11Resolved: [
                    ...batch.fr11Resolved,
                    { file: pending.file, resolution: 'keep_copy' },
                ],
            };
            continueMassUnfavoriteAfterConfirms();
            return;
        }
        if (
            pending &&
            canResolveUnfavoriteConfirm(
                unfavoriteGateRef.current,
                pending.flightToken,
            )
        ) {
            setUnfavoriteGate(endUnfavorite());
        } else if (
            pending &&
            unfavoriteGateRef.current.sessionId === pending.flightToken
        ) {
            setUnfavoriteGate(endUnfavorite());
        }
    }

    /**
     * FR-11 A/B/C/D → resolution для remove_favorite_copy.
     * B: `choose_folder:<path>` (заглушка BE P4b может отклонить — UI показывает выбор папки).
     * Массовый режим копит resolution и показывает следующий FR-11 или flush.
     */
    async function resolveMissingOriginUnfavorite(
        resolution:
            | 'return_to_source'
            | 'keep_copy'
            | 'recycle_copy'
            | `choose_folder:${string}`,
    ) {
        const pending = favoriteMissingOrigin;
        if (!pending) {
            return;
        }
        const pass = beginUnfavoriteConfirmPass(
            unfavoriteGateRef.current,
            pending.flightToken,
        );
        if (!pass) {
            return;
        }
        setUnfavoriteGate(pass);
        setFavoriteMissingOrigin(null);

        const batch = unfavoriteBatchRef.current;
        if (
            batch &&
            batch.sessionId === pending.flightToken &&
            batch.fr11Files.some(
                (file) => pathKey(file.path) === pathKey(pending.file.path),
            )
        ) {
            unfavoriteBatchRef.current = {
                ...batch,
                fr11Files: batch.fr11Files.filter(
                    (file) => pathKey(file.path) !== pathKey(pending.file.path),
                ),
                fr11Resolved: [
                    ...batch.fr11Resolved,
                    { file: pending.file, resolution },
                ],
            };
            continueMassUnfavoriteAfterConfirms();
            return;
        }

        if (resolution === 'keep_copy') {
            try {
                await invoke<RemoveFavoriteCopyResult>('remove_favorite_copy', {
                    path: pending.file.path,
                    confirmed: true,
                    resolution: 'keep_copy',
                });
            } catch {
                // Копия уже на месте после needs_confirm — локальной отмены достаточно.
            } finally {
                setUnfavoriteGate(endUnfavorite());
            }
            return;
        }

        const file = pending.file;
        const key = pathKey(file.path);
        const overlayGeneration = startFavoriteStarOverlay(
            key,
            false,
            operationId(),
        );
        lockedUnfavoritePathsRef.current.add(key);
        markBusy([key], true);
        try {
            const removal = await invoke<RemoveFavoriteCopyResult>(
                'remove_favorite_copy',
                {
                    path: file.path,
                    confirmed: true,
                    resolution,
                },
            );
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
            setUnfavoriteGate(endUnfavorite());
        }
    }

    async function resolveMissingOriginChooseFolder() {
        const pending = favoriteMissingOrigin;
        if (
            !pending ||
            !canResolveUnfavoriteConfirm(
                unfavoriteGateRef.current,
                pending.flightToken,
            )
        ) {
            return;
        }
        const directory = await selectFolder();
        if (!directory) {
            // Пикер отменён — диалог остаётся открытым (токен жив).
            return;
        }
        await resolveMissingOriginUnfavorite(`choose_folder:${directory}`);
    }

    function unfavoritePromptCopy(kind: RemoveFavoriteConfirmKind): {
        text: string;
        confirmLabel: string;
    } {
        if (kind === 'unknown_origin') {
            return {
                text: `${t('selection.favoriteUnknownTitle')}\n\n${t('selection.favoriteUnknownBody')}`,
                confirmLabel: t('selection.favoriteMoveLabel'),
            };
        }
        return {
            text: `${t('selection.favoriteChangedTitle')}\n\n${t('selection.favoriteChangedBody')}`,
            confirmLabel: t('selection.favoriteSaveCopyLabel'),
        };
    }

    return {
        openNextMassFr11Dialog,
        openMassStandardConfirmDialog,
        continueMassUnfavoriteAfterConfirms,
        cancelMassTrashUnfavorite,
        confirmMassTrashUnfavorite,
        confirmBatchUnfavorite,
        skipBatchUnfavorite,
        cancelMissingOriginUnfavorite,
        resolveMissingOriginUnfavorite,
        resolveMissingOriginChooseFolder,
        unfavoritePromptCopy,
        resolveTrashUnfavorite,
    };
}
