# Implementation Plan: Gallery Evolution

**Branch**: `004-gallery-evolution` (planning id only) | **Date**: 2026-12-12 | **Spec**: [spec.md](./spec.md)

**Working directory**: `C:\Users\Pavel\Desktop\ImageGrid` (ordinary Git branch only — no worktree/clone; see `.cursor/rules/git-branch-workflow.mdc`)

**Git checkout**: `feat/gallery-evolution`, created from `docs/portfolio-presentation` after commit `42ae38a`. Code changes for this feature stay on this branch. Do not stash, reset, or open a second checkout.

**Input**: Feature specification from `/specs/004-gallery-evolution/spec.md`

## Summary

Ship an update that keeps today's behavior and the current installer publication, then add four product changes and a separate structure pass.

The person can hide the whole left navigation. Folders remain reachable from the drive-level screen, including favorite-folder shortcuts, and from the gallery's existing up and open actions. The left edge does not bring the block back.

A downward jump stays at the true bottom while a long folder is still loading, including after row heights change. The busy mark on that control stays until every photo has a first usable preview or a visible failure. A cache limit does not end the mark early.

A photo star updates immediately. The stored result is still one independent copy. Closing the app or switching folders does not create a second copy and does not report success early.

A written recommendation covers how a full-screen photo could be closed. The close behavior does not change in this wave.

Large-folder speed is diagnosed before any required optimization. Oversized screens are split only in behavior-preserving slices, after the behavior fixes they would otherwise hide.

## Technical Context

**Language/Version**: TypeScript / React UI, Rust / Tauri 2 backend. Versions already pinned in the repo.

**Primary Dependencies**: No new library. Existing gallery, favorites, scanner, thumbnail, and cache modules.

**Storage**: Existing preferences, existing SQLite journal for file operations, favorite copies as files on disk. No schema change in this wave.

**Testing**: `npm test` for the named gallery and favorites modules, `cargo test favorites_copy_recovery`, manual smoke on fixtures. See [quickstart.md](./quickstart.md).

**Target Platform**: Windows desktop. Installed upgrades of the existing app.

**Project Type**: Desktop photo viewer.

**Performance Goals**: Star visible in under 1 second while older copies continue (SC-006). Busy mark matches folder readiness (SC-004). A 2000-photo open produces a written timing split (SC-008). No frame-rate target is claimed here.

**Constraints**: Originals are not mutated. Results apply only to the open folder. Installer and GitHub publication stay on the 002 path. Thumbnail scheduler (I9) is UNVERIFIED and is not rewritten from this plan. Hard links and a shortcut favorite mode are out of scope.

**Scale/Scope**: Folders of about 2000 photos for diagnosis. Favorite batches of about 50 fixture photos for the close-and-reopen check. Six screens or modules above roughly 800 lines are the structure scope. `GalleryPage.tsx` is about 6400 lines.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Gate | Result |
|------|--------|
| I. Photo and data safety | Pass. New stars stay independent copies. Originals are not modified. Tests use fixtures. Success requires a finished journal, not an early star. |
| II. Business invariants | Pass. I4, I7, I8, and I10 stay in force. I9 is left UNVERIFIED. No invariant is redefined by the structure slices. |
| III. Directory session | Pass. A folder change drops the previous hold, busy mark, and thumbnail results. Favorite progress from the previous folder does not paint the new folder. |
| IV. Scoped reversible change | Pass for this document. It does not authorize source edits. Each later code slice needs its own sealed task. Behavior slices and structure slices are different tasks. |
| V. Evidence before claim | Pass. Large-folder timings stay UNVERIFIED until the diagnosis slice writes them down. Scheduler changes are not assumed. |
| VI. One working directory | Pass. Planning stayed in the current checkout. No worktree. |

Post-design: the contracts add no second copy path, no schema migration, and no release-asset change. The gate still passes. Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/004-gallery-evolution/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── navigation-visibility.md
│   ├── scroll-readiness.md
│   ├── favorite-copy.md
│   └── release-compat.md
├── spec.md
└── tasks.md              # not created by this command
```

### Source Code (repository root)

```text
src/
├── pages/gallery/GalleryPage.tsx
├── widgets/gallery-grid/          # grid, layout, jump control
├── widgets/folder-sidebar/
├── widgets/settings-dialog/
├── widgets/image-viewer/
├── features/gallery/              # session, viewport, thumbnail progress
└── features/favorites/            # overlay, queue, copy coordination

src-tauri/src/
├── commands/                      # browse_directory, run_file_operation
├── scanner/                       # listing
├── pipeline/                      # session, execute_file_operation, reconcile_on_boot
├── file_ops/                      # CopyToLocalFavorites
├── thumbnail/
└── cache/
```

**Structure Decision**: UI changes land in the existing FSD layers. Rust stays a modular monolith: scanner lists, pipeline owns session and the operation journal, file_ops copies. Structure slices move code along the eight cuts in [research.md](./research.md) section 6. They do not rename IPC.

## Implementation phases

Code still waits for `tasks.md` and a sealed task per slice. Order:

1. **Diagnosis.** Cold and warm open of about 2000 fixture photos. Write the timing split. No scheduler or schema edit.
2. **Downward hold and busy mark.** One behavior task. Close the cache-limit gap and the early release of the hold. Tests in quickstart sections 1 and 2.
3. **Navigation checkbox and drive-level shortcuts.** One behavior task. Default remains visible. Depends on phase 2 only in the sense that both touch the gallery shell. They stay separate diffs.
4. **Immediate star with a finished copy.** One high-risk behavior task. Same copy command and journal. UI must not block the next star on the previous copy, and must not report success early. App restart resumes the pending operation once.
5. **Structure slices.** Eight pure moves from research section 6, each sealed, after the tests from phases 2–4 exist so a move cannot silently drop the new behavior. Sidebar, settings panels, and the viewer wait for a later wave.
6. **Close recommendation.** A short note only. No viewer behavior change.
7. **Update check.** Install over an existing fixture profile. Confirm 002 publication assets are unchanged and preferences plus favorite copies survive.

Full-screen close implementation, a shortcut favorite mode, a hard link, a thumbnail-scheduler rewrite, and a SQLite migration are outside this plan.

## Complexity Tracking

No constitution violation needs a justification table.
