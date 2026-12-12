---
description: "Task list for gallery evolution"
---

# Tasks: Gallery Evolution

**Input**: Design documents from `/specs/004-gallery-evolution/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included. `quickstart.md` names the checks that lock each behavior slice.

**Organization**: One phase per user story. Code stays on `feat/gallery-evolution`. Each source-changing slice gets its own short commit after the slice works. A sealed task under `docs/refactoring/tasks/` is required before that slice edits application source.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US8)

## Phase 1: Setup

**Purpose**: Point the feature at the implementation branch. No new libraries.

- [x] T001 Record `feat/gallery-evolution` as the implementation checkout in `specs/004-gallery-evolution/plan.md` and `specs/004-gallery-evolution/spec.md`

---

## Phase 2: Foundational

**Purpose**: Keep release, originals, and the thumbnail scheduler out of every later slice.

- [ ] T002 Confirm `.github/workflows/release.yml` and `specs/002-stitchvue-release-auto-update/contracts/release-artifacts.md` stay unchanged, and list them as forbidden paths in the first sealed task under `docs/refactoring/tasks/`
- [ ] T003 Confirm `src-tauri/src/pipeline/mod.rs` scheduler (`pick_index`, workers) and `src-tauri/src/database/mod.rs` migrations are forbidden until a written 2000-photo diagnosis says otherwise

**Checkpoint**: Later slices may edit UI and the existing favorite-copy completion path. They may not add a dependency, a schema migration, or a release asset.

---

## Phase 3: User Story 1 - Update without losing current behavior (Priority: P1)

**Goal**: An existing installation keeps photos, favorite copies, last folder, layout memory, pin memory, and language. Missing new preferences mean the left navigation is visible and a new star still stores an independent copy.

**Independent Test**: Install over a fixture profile that already has a last folder and favorite copies. Confirm they survive and the published installer set matches `specs/004-gallery-evolution/contracts/release-compat.md`.

- [x] T004 [US1] Keep the absent-preference default "navigation shown" in `src/features/settings/lib/settingsPreferences.ts` when the navigation checkbox from US3 is added. Evidence: missing key stays `true` in `settingsPreferences.ts`.
- [x] T005 [US1] Extend `src/features/settings/lib/settingsPreferences.test.ts` so a saved file without the new key still loads with navigation shown. Evidence: `keeps the left navigation visible when the saved file has no key`.
- [x] T006 [US1] Check an upgrade of a fixture profile against `specs/004-gallery-evolution/quickstart.md` section 6 and record the result in `specs/004-gallery-evolution/quickstart.md`. Evidence: the older-preference fixture keeps the navigation shown and the last folder. `Setup.exe` was not run.

**Checkpoint**: Update path is unchanged. New keys do not reset old behavior.

---

## Phase 4: User Story 2 - Scroll to the true bottom (Priority: P1)

**Goal**: A downward jump stays at the moving bottom, including after row heights change, until the person scrolls up. The busy mark stays until every photo has a first usable preview or a visible failure. A cache limit does not end the mark.

**Independent Test**: `npm test -- src/features/gallery/lib/thumbnails/folderThumbnailsPending.test.ts` and `npm test -- src/features/gallery/model/viewport/useGalleryScrollJump.test.ts`, then the slow-folder smoke in `specs/004-gallery-evolution/quickstart.md` section 4.

- [ ] T007 [US2] Seal a task file under `docs/refactoring/tasks/` whose allowed paths are only the scroll and thumbnail-pending files in this phase
- [x] T008 [P] [US2] Change `folderThumbnailsPending` in `src/features/gallery/lib/thumbnails/folderThumbnailsPending.ts` so `cacheCapped: true` stays pending while `settledCount < imageCount`. A visible failure and a tier of at least 256 still count as settled. A sharper preview does not. Evidence: `npm test` 2026-12-12, fail 0, test `pipeline completed stops the spinner, cache cap does not`.
- [x] T009 [P] [US2] Update `src/features/gallery/lib/thumbnails/folderThumbnailsPending.test.ts` for that cache-limit case. Evidence: same run.
- [x] T010 [US2] Change `shouldClearPendingScrollToEnd` in `src/features/gallery/lib/viewport/galleryScrollJump.ts` so header geometry alone does not release the hold. Release when the person scrolls up, or when the view is at the bottom and folder readiness is true. Evidence: tests `stays at bottom until previews are ready` and `ignores programmatic scroll up`.
- [x] T011 [US2] Pass folder readiness from `src/pages/gallery/GalleryPage.tsx` through `src/features/gallery/model/viewport/useGalleryScrollJump.ts`, and re-stick after the jump animation if the bottom moved. `previewsReady` is `!folderThumbsLoading`. Existing `stickAfterJump` still reconciles after the animation.
- [x] T012 [US2] Update `src/features/gallery/model/viewport/useGalleryScrollJump.test.ts` for hold-through-row-growth and for an app-driven scroll update that must not release the hold. Evidence: same `npm test` run, fail 0.
- [x] T013 [US2] Keep the busy mark on `src/widgets/gallery-grid/GalleryScrollJumpButton.tsx` when the arrow flips upward, until `folderThumbsLoading` from `src/features/gallery/useGalleryThumbProgress.ts` is false under the new rule. The button already keeps the mark while `loading` is true; T008 keeps that flag true until previews settle.

**Checkpoint**: Downward jump and the busy mark match `specs/004-gallery-evolution/contracts/scroll-readiness.md`. Commit this slice on its own.

---

## Phase 5: User Story 3 - Turn the left navigation off (Priority: P2)

**Goal**: An interface checkbox hides the whole left block. Default and missing value: shown. The left edge does not reveal it. The open photo, selection, and gallery position survive the toggle.

**Independent Test**: Toggle, restart, and confirm the choice persists. With the block hidden, open a folder from the drive-level screen or with the existing up and open-folder actions.

- [ ] T014 [US3] Seal a task file under `docs/refactoring/tasks/` for the navigation preference and shell only
- [x] T015 [P] [US3] Add `showLeftNavigation` to `AppPreferences` in `src/features/settings/lib/settingsPreferences.ts`. Absent value means `true`. Reset-to-defaults keeps it `true`. Evidence: settings preference tests, fail 0.
- [x] T016 [P] [US3] Add the checkbox on the interface tab in `src/widgets/settings-dialog/SettingsDialog.tsx` and the shipped strings in `src/shared/i18n/locales/en.json`, `ru.json`, `de.json`, and `zh-Hans.json`.
- [x] T017 [US3] Hide `src/widgets/folder-sidebar/FolderSidebar.tsx` from `src/pages/gallery/GalleryPage.tsx` when the preference is false, without enabling edge reveal and without clearing selection or closing `src/widgets/image-viewer/ImageViewer.tsx`.
- [x] T018 [US3] Extend `src/features/settings/lib/settingsPreferences.test.ts` for the missing key, the saved hidden value, and reset. Evidence: `keeps the left navigation visible when the saved file has no key`, `persists a hidden left navigation`.

**Checkpoint**: The block can be fully hidden and the gallery shell still works. Commit this slice on its own.

---

## Phase 6: User Story 4 - Favorite folders on the start screen (Priority: P2)

**Goal**: Favorite folders appear once on the drive-level screen. No directory is created on a drive. A missing target shows unavailable.

**Independent Test**: Mark folders favorite, open the drive-level screen, open a shortcut, and open one whose path is gone.

- [ ] T019 [US4] Seal a task file under `docs/refactoring/tasks/` for drive-level shortcuts only
- [x] T020 [US4] Show existing folder favorites from `src/widgets/folder-sidebar/FolderSidebar.tsx` on the drive-level folder list in `src/pages/gallery/GalleryPage.tsx` and `src/widgets/folder-tile/FolderViewTile.tsx`, using path identity for one tile per path. Evidence: `driveLevelFolders` test, one slash-variant path.
- [x] T021 [US4] Render a missing, renamed, or disconnected shortcut as unavailable in that same drive-level list, without creating a directory. A failed `list_subfolders` marks the tile and does not call open.
- [x] T022 [P] [US4] Add a fixture test in `src/features/folder/lib/driveLevelFolders.test.ts` that one path with different slashes appears once and a missing path stays unavailable. Evidence: 2 passed.

**Checkpoint**: Shortcuts are visible where drives are visible, including when the left block is hidden. Commit this slice on its own.

---

## Phase 7: User Story 5 - Immediate photo favorite (Priority: P2)

**Goal**: The star updates immediately from the thumbnail and from the viewer. The stored result is still one independent copy. Another folder stays responsive. Close and relaunch do not create a second copy or report a partial file as finished.

**Independent Test**: `cargo test favorites_copy_recovery --` plus the overlay tests under `src/features/favorites/`. Smoke: star many fixture photos, switch folder, star more, restart.

- [ ] T023 [US5] Seal a high-risk task file under `docs/refactoring/tasks/` for the favorite click path and the existing copy command. Allowed behavior is the current `CopyToLocalFavorites` journal, not a new command
- [x] T024 [US5] Stop a second star waiting on the in-flight copy in `src/pages/gallery/GalleryPage.tsx` and `src/features/favorites/lib/favoriteOptimisticOverlay.ts`, while `favoriteDisplayOn` still shows the desired star immediately. Later stars queue and the overlay paints before the copy returns.
- [x] T025 [US5] Report success only after the copy journal finishes in `src-tauri/src/file_ops/favorites.rs` and the pipeline execute path. A failed or partial copy rolls the star back and does not drop an unrelated path. Evidence: the page confirms a path only when status is `copied` or `already_exists` and `errorCode` is empty; journal-incomplete outcomes call `rollbackIndeterminateFavoriteOverlay`.
- [x] T026 [US5] Resume a pending copy once on the next launch through the existing boot reconcile, without starting a second `CopyToLocalFavorites` for a completed photo. Evidence: `cargo test --lib favorites_copy_recovery` 2026-12-12, 10 passed, including `t4_boot_reconcile_picks_up_pending_with_destination`, `t6_double_reconcile_is_idempotent`, and `t7_repeat_add_uses_already_exists_without_duplicate_files`.
- [x] T027 [P] [US5] Extend `src/features/favorites/lib/favoriteOptimisticOverlay.test.ts` for an immediate star, a rollback, and two folder batches that do not clear each other's paths. Evidence: pending star, rollback, and `two folder add batches do not clear each other's pending paths`.

**Checkpoint**: Star latency and copy safety match `specs/004-gallery-evolution/contracts/favorite-copy.md`. Commit this slice on its own.

---

## Phase 8: User Story 6 - Understand slow folder opens (Priority: P3)

**Goal**: A written diagnosis separates listing, ordering, layout, first previews, and remaining previews, and separates disk wait from app wait. No scheduler change comes from this phase.

**Independent Test**: Cold and warm open of about 2000 fixture photos, with the times written down.

- [x] T028 [US6] Write the cold and warm timings into `specs/004-gallery-evolution/research.md` section 5. Use fixture photos only. Leave I9 UNVERIFIED unless the numbers show the wait is in the scheduler and the owner re-scopes the work. Evidence: 2026-12-12 debug fixture run. Listing under 90 ms, sequential headers about 1.05 s, first 24 HD previews about 0.49 s. I9 stays UNVERIFIED. No scheduler change.

**Checkpoint**: Diagnosis exists. No production code change in this phase.

---

## Phase 9: User Story 7 - Decide how a full-screen photo can be closed (Priority: P3)

**Goal**: A written recommendation. The current close behavior stays.

**Independent Test**: The note answers a visible close mark, a hint that pressing the photo closes it, and one further pattern, each for zoom or drag, first and last photo, touch, light and dark photos, and an open dialog.

- [x] T029 [US7] Write the recommendation in `specs/004-gallery-evolution/research.md` section 8. Do not edit `src/widgets/image-viewer/ImageViewer.tsx`. Recommendation: corner mark with the existing press-on-photo close. No viewer code change.

**Checkpoint**: Recommendation is reviewable. Viewer behavior is unchanged.

---

## Phase 10: User Story 8 - Readable structure without behavior change (Priority: P3)

**Goal**: Pure moves after the behavior tests exist. A typical unit is about 800 lines. No behavior change inside a move.

**Independent Test**: Rerun the tests from US2 and US5 and the smoke from `specs/004-gallery-evolution/quickstart.md` section 4. Results match the pre-move build.

- [x] T030 [US8] Move folder load and open from `src/pages/gallery/GalleryPage.tsx` into `src/features/gallery/model/directory/` with the same `requestId` behavior. Evidence: `useGalleryFolderLoad` keeps the three `requestId` checks and calls `beginDirectorySession` before browse. `npm run typecheck` passed.
- [x] T031 [US8] Move scroll reporting from `src/pages/gallery/GalleryPage.tsx` into `src/features/gallery/model/viewport/`. Evidence: `useGalleryScrollReporting`. `npm run typecheck` passed. Scroll tests passed.
- [x] T032 [US8] Move the thumbnail progress subscription from `src/pages/gallery/GalleryPage.tsx` into `src/features/gallery/model/pipeline/`. Evidence: `useGalleryThumbProgress` now lives beside `galleryPipelineEvents`, which already listens for thumbnail events. Thumb progress tests passed.
- [x] T033 [P] [US8] Move star and add-queue coordination from `src/pages/gallery/GalleryPage.tsx` into `src/features/favorites/model/`. Evidence: `useFavoriteAddQueue`. A second star still queues. `npm run typecheck` passed.
- [x] T034 [P] [US8] Move mass-unfavorite dialogs from `src/pages/gallery/GalleryPage.tsx` into `src/features/favorites/model/`. Evidence: `useMassUnfavoriteDialogs`. Confirm and cancel paths are the same functions. `npm run typecheck` passed.
- [x] T035 [P] [US8] Move file actions from `src/pages/gallery/GalleryPage.tsx` into `src/features/selection/model/`. Evidence: `useGalleryFileActions`. A favorites click during a running copy still calls `tryQueueFavoriteAdds` and returns. `npm run typecheck` passed.
- [x] T036 [P] [US8] Extract grid scroll and header effects from `src/widgets/gallery-grid/StitchVueGrid.tsx` into a neighboring hook. Evidence: `useStitchVueGridScroll` holds the header-height and scroll-compensation effects. Folder-change scroll reset and scroll restore stay in the component so their order among other effects does not change. `npm run typecheck` passed.
- [x] T037 [P] [US8] Split mosaic and column publication in `src/widgets/gallery-grid/layout.ts` into sibling modules. Evidence: layout tests 67 passed. `decodeWindow` stays re-exported from `layout.ts`.

**Checkpoint**: Each move is its own commit. `GalleryPage.tsx` may remain the composer above 800 lines. Sidebar helpers, settings panels, and the viewer wait for a later wave.

---

## Phase 11: Polish

**Purpose**: Cross-check the stories against the quickstart.

- [ ] T038 Run the manual smoke in `specs/004-gallery-evolution/quickstart.md` section 4 on fixture photos and record what is still open
- [x] T039 Confirm `specs/004-gallery-evolution/contracts/release-compat.md` still matches the release workflow after the behavior commits. Evidence: `.github/workflows/release.yml` and `specs/002-stitchvue-release-auto-update/contracts/release-artifacts.md` have no diff from `42ae38a`. The contract still names the same setup executable, signature, and `latest.json` path.

---

## Dependencies & Execution Order

### Phase Dependencies

- Setup and foundational gates block source edits.
- US2 is the first code slice. US3 and US4 follow. US4 is what makes a hidden left block still usable, so US4 comes immediately after US3.
- US5 is independent of the scroll work and follows US3 only to keep gallery-shell commits apart.
- US6 can run at any time and does not block US2. It blocks any later speed change.
- US7 can run at any time and edits no viewer code.
- US8 starts only after US2 and US5 tests exist.
- US1's upgrade check runs after the preference and favorite slices exist, and again in polish.

### User Story Dependencies

- **US1**: No feature code of its own beyond the default for the US3 preference. Verification is last.
- **US2**: Starts after the foundational forbidden-path list.
- **US3**: Starts after US2 so the shell commits stay separate.
- **US4**: Starts after US3. Uses existing folder favorites. Does not create a directory.
- **US5**: Starts after US3. Does not change US2.
- **US6**: Parallel with product slices. No production code.
- **US7**: Parallel. Documentation only.
- **US8**: After US2 and US5.

### Parallel Opportunities

- T008 and T009 can run with the test update beside the pending helper before the page wiring in T011.
- T015 and T016 touch different files.
- T022 can be written beside the shortcut work.
- T027 can be written beside the star rollback.
- T033–T037 touch different destination folders once T030–T032 have left `GalleryPage.tsx` compiling.

### Parallel Example: User Story 2

```text
T008 folderThumbnailsPending.ts cache-limit rule
T009 folderThumbnailsPending.test.ts
```

T010–T013 wait on those two, then land together as one scroll commit.

## Implementation Strategy

### MVP First

1. Finish T001–T003.
2. Implement US2 (T007–T013) and commit.
3. Stop and run the two targeted tests plus one slow-folder smoke.

### Incremental Delivery

1. US2 scroll and busy mark.
2. US3 hide navigation, then US4 drive-level shortcuts.
3. US5 immediate star with a single background copy.
4. US6 diagnosis and US7 close recommendation whenever, without production edits.
5. US8 pure moves, one commit each.
6. US1 upgrade check and T038–T039.

### Commit rule

One short Conventional Commit after each of US2, US3, US4, US5, and after each US8 move. Documentation-only tasks can share a docs commit. No AI trailers.

## Notes

- Original photos and the live database are not test targets.
- A hard link and a shortcut favorite mode are out of scope.
- I9 stays UNVERIFIED. Do not rewrite the thumbnail scheduler inside these tasks.
