# Research: Gallery Evolution

Date: 2026-12-12. Measurements of a 2000-photo folder were not run. Durations below are UNVERIFIED.

## 1. New photo star stores an independent background copy

**Decision:** The star updates immediately. The stored result remains one independent copy that does not change the original. This wave adds no shortcut-or-copy setting. Hard links stay rejected.

**Rationale:** Owner chose this on 2026-12-12. It matches Constitution I and invariants I8 and I10. The star path already paints before the copy finishes: `toggleFavoriteFile` sets an overlay before `run_file_operation`. What still feels slow is waiting on that operation, and a second star can be blocked while it is in flight.

**Alternatives considered:** A setting for shortcut vs copy. A shortcut now, with a later action that copies original bytes. Both were offered and declined. A hard link was rejected because editing the favorite would change the original.

**Completion rule:** Success is reported only after the copy is recorded (`finish_op` and the origin-copy link). Closing the app leaves a pending journal entry. The next launch resumes that same operation and does not start a second copy. A partial file is not shown as a finished favorite.

## 2. Hidden left navigation

**Decision:** The new checkbox hides the whole left block. After an update the block stays visible until the person turns it off. With it hidden, folders open from the drive-level screen (including favorite-folder shortcuts) and from the gallery's existing up and open-folder actions. The left edge does not reveal the block. No thin strip remains. Edge-peek and pin memory stay separate settings and do not override a full hide.

**Rationale:** Owner chose a real off switch. Favorite-folder shortcuts on the drive-level screen are the way back to favorite places when the block is gone.

**Alternatives considered:** Temporary reveal from the left edge. A thin strip that keeps favorites and drives. Both were declined.

## 3. Jump-control busy mark

**Decision:** The mark stays until every photo in the open folder has a first usable preview or a visible failure. A cache limit does not end the mark early. A sharper preview after the first usable one does not keep it running. A failed preview counts as finished and stays visibly failed.

**Rationale:** Owner chose this. Today `folderThumbnailsPending` returns not-pending when `cacheCapped` is true even if some photos still lack a first preview (`src/features/gallery/lib/thumbnails/folderThumbnailsPending.ts`). The jump control uses that flag via `folderThumbsLoading`. That is the gap FR-008 closes. The cache limit may still stop background work. Only the mark's definition of "ready" changes.

**Alternatives considered:** End the mark when the cache limit stops work. Cover only the current screen. Both were declined.

## 4. Downward hold during a long load

**Decision:** After a downward jump, the view stays at the moving bottom while the list grows and while row heights change, until the person scrolls up or opens another folder. Arrival of photos without that jump does not pull the view down.

**Rationale:** The hold already follows `scrollHeight` growth (`shouldStickFollowScrollGrowth`). It does not follow later row-height growth. `shouldClearPendingScrollToEnd` releases the hold when the list is complete, header geometry is complete, and the view is at the bottom. Row heights can still change after that, when first previews replace placeholders. The hold therefore releases before the true bottom exists.

**Implementation consequence:** Release the hold only when the person scrolls up, the folder changes, or the view is at the bottom and folder readiness (section 3) is true. Re-stick after a jump animation if the bottom moved during the animation. Pointer jitter and the app's own scroll updates do not count as an upward scroll.

**Alternatives considered:** Stick forever against an upward scroll. Rejected. The spec cancels the hold on an intentional upward scroll.

## 5. Slow open of about 2000 photos

**Decision:** This wave records a diagnosis before any required speed change. No thumbnail-scheduler rewrite and no SQLite schema change. The clock below does not put the wait in the scheduler. I9 stays UNVERIFIED.

**Measurement (2026-12-12).** Debug `cargo test` build, the same class of build as `tauri dev`, not the release installer. CPU: AMD Ryzen 5 3600. The fixture was created in the test and read immediately, so the OS file cache was warm. The user photo library was not opened.

| Stage | What was timed | Result |
|-------|----------------|--------|
| Listing, 2000 one-byte `.jpg` names | `a_validated_listing_hit_matches_the_cold_scan` | C: temp cold 59.62 ms, validated hit 4.57 ms. E: temp cold 48.30 ms, validated hit 4.20 ms. |
| Listing, 2000 JPEG 64×48 plus one 1920×1080 | ignored `bench_open_2000_tiny` on C: temp | Cold 85.30 ms, warm memory hit 5.71 ms, 2001 files. |
| Sort in the UI | `sortPhotos` on 2000 in-memory records, second call | Name 16.13 ms. Date 0.12 ms. |
| Layout with known aspects | `layoutGallery`, 2000 aspects, second call | Grid 0.36 ms. Mosaic 8.28 ms. Columns 1.16 ms. |
| Width and height | `metadata::read_header`, sequential, same 2001 JPEGs | 1051.96 ms, 0 failures. One 1920×1080 header alone: 0.09 ms. |
| First tiny previews | 24 of the 64×48 JPEGs, tiers 512 and 256, 4 workers | 11.39 ms, 0 failures. |
| First HD previews | 24 copies of the 1920×1080 JPEG, tiers 512 and 256, 4 workers | 494.77 ms, 0 failures. One such file alone: 74.38 ms. |

C: is the volume that holds `%TEMP%` and its size matches the 512 GB SSD. E: together with F: matches the 2 TB disk. The bus type was not queried. These fixture numbers do not authorize a scheduler or schema change.

**Standing rule for later speed checks.** Measure `E:\Последнее на разбор\DJI_002` by reading it only. Do not create, rename, or delete anything in that folder, including its child folder. Before every repeat, clear the app thumbnail and size rows for that folder (thumbnail files only under `%LOCALAPPDATA%\StitchVue\cache`) and drop the system file cache, so the folder is opened as a first open. Favorites, trash, and the photos themselves stay untouched.

**Read-only open of `E:\Последнее на разбор\DJI_002` (2026-12-12).** The folder was not modified. Direct children: 570 JPEG (about 3.3 GB, roughly 3–11 MB each), 424 other files, one child folder. The child folder was not opened. Debug `cargo test`, `bench_open_readonly_dir`. Listing and headers use the app's own functions. The first 24 previews are an in-memory decode with 4 workers, not the thumbnail scheduler, so I9 stays UNVERIFIED.

| Stage | Cold | Warm |
|-------|------|------|
| Listing | 343.59 ms (570 images) | 2.56 ms |
| Headers, sequential, 570 JPEG, 0 failures | 11671.87 ms | 57.58 ms |
| First 24 previews, tiers 512 and 256, 0 failures | 1644.96 ms | 1312.63 ms |

The header pass drops from about 11.7 s to about 0.06 s once the bytes are cached, so that wait is the disk. Listing and the first screen of previews are much smaller. No scheduler or schema change follows from this.

A later repeat cleared the app cache for this folder only: 898 thumbnail rows and files under the app cache, 574 size rows. The photo folder stayed at 994 files and one child folder. Windows refused to drop its file cache (`0xC0000061`, privilege not held), so that repeat still read warm file bytes: listing 17.75 ms, headers 59.87 ms, first 24 previews 1281.21 ms. Those numbers are not a first open from disk. The cold disk times remain the first read-only pass above.

**Rationale:** Stages and where they live:

| Stage | Where it lives | Notes |
|-------|----------------|-------|
| Listing | `browse_directory` → `scanner` listing cache and `scan_directory` | Directory read and per-file metadata before indexing. First suspect on a slow disk. |
| Sort | `galleryOrder` / `sortPhotos` | Usually smaller than a full metadata pass. |
| Geometry | Pipeline metadata pass, `listingHasCompleteGeometry` | Waits for height or failure. |
| First previews | Thumbnail ready events, tier at least 256 | This is what the busy mark waits for after section 3. |
| Sharper previews | Higher tiers | Must not hold the busy mark. Can still use the disk. |
| EXIF dates | No separate UI gate found | Sort dates come from listing modification time. |

A cold open and a warm open are both required. Leaving the folder must drop that session's results and must not leave the disk busy for the next folder (I1).

**Alternatives considered:** Rewrite thumbnail priority now. Rejected. On the warm debug fixture the scheduler was not on the measured path, and a cold read of large photos on the 2 TB disk is still unmeasured.

## 6. Frontend split

**Decision:** Behavior changes ship in their own sealed tasks. Structure slices are pure moves afterward, locked by tests of the behavior that was just fixed. A typical unit after the split is about 800 lines. Frontend layers stay `pages` → `widgets` → `features` → `entities` → `shared`.

**Rationale:** Line counts from the decomposition pass (total lines): `GalleryPage.tsx` 6422, `StitchVueGrid.tsx` 1362, `layout.ts` 1310, `FolderSidebar.tsx` 920, `SettingsDialog.tsx` 916, `ImageViewer.tsx` 823. A non-blank recount is in the same range. Files under `features/gallery` and `features/favorites` are already under 800 lines. The page still owns directory load, scroll, thumbnail subscription, and favorite actions.

Proposed moves, each preserving current behavior:

1. Folder load and open into `features/gallery/model/directory`.
2. Scroll reporting into `features/gallery/model/viewport`.
3. Thumbnail progress subscription into `features/gallery/model/pipeline`.
4. Star and add queue into `features/favorites/model`.
5. Mass unfavorite dialogs into their own favorites model module.
6. File actions into `features/selection/model`.
7. Grid scroll and header effects into a hook beside `StitchVueGrid`.
8. Mosaic and column layout into sibling modules beside `layout.ts`.

The page remains a composer and can stay above 800 lines until a later wave. Sidebar helpers, settings panels, and the viewer are that later wave. `ImageViewer` sits on the 800-line boundary.

**Alternatives considered:** Split and change behavior in one diff. Rejected. A regression would have no single cause.

## 7. Backend shape

**Decision:** Keep the current modular monolith. Listing stays in `scanner`. Thumbnails stay in `pipeline`, `thumbnail`, and `cache`. Favorite copies stay in `file_ops` under `Pipeline::execute_file_operation`, action `CopyToLocalFavorites`. The UI stops treating "operation started" as success. `Ok` remains after the journal finishes. Progress carries the operation and the directory and is ignored for a different open folder. Boot reconcile resumes a pending copy. No FSD layout in Rust. No new shortcut command.

**Rationale:** This matches `docs/ARCHITECTURE.md` and avoids an unmeasured scheduler or schema change.

**Alternatives considered:** A new favorites subsystem or a schema migration for shortcuts. Rejected with the owner's copy decision.

## 8. Full-screen close

**Decision:** Do not change close behavior in this wave. When the owner later picks a control, use one pattern: a small close mark in the corner that appears together with the top chrome, plus the existing press-on-the-photo close. The mark is the obvious control. Pressing the photo stays as the fast gesture. Do not add a second, always-visible caption.

**Why this pattern:** People already expect a corner mark in viewers. A hint that says “press the picture to close” teaches the fast gesture once, then gets out of the way. Side arrows stay for previous and next.

**What each case does under this pattern:**

- Zoomed or dragged photo: dragging moves the photo and does not close it. A short press on the photo closes it only when the finger or cursor did not drag. The corner mark always closes.
- First and last photo: the empty side does not become a close zone. Previous and next stay on the sides that have another photo. Close stays on the mark, or on a short press in the middle of the photo.
- Touch, no hover: the corner mark is visible without a hover. A tap on the photo closes it. A swipe still moves to the next or previous photo.
- Light and dark photos: the mark sits on a small dark scrim, so a white glyph stays visible on a bright picture and on a dark one.
- Another dialog is open: presses on the photo and on the mark do not close the photo. The dialog takes the press.

**Alternatives considered:**

- Only a hint, no mark. Rejected: the hint is easy to miss, and touch has no hover.
- Only the mark, remove press-to-close. Rejected: the fast gesture is already there and should stay.
- Implement the mark in this wave. Rejected until the owner picks the pattern.

## 9. Update and publication

**Decision:** The installer build and GitHub publication flow stay as specified in `specs/002-stitchvue-release-auto-update`. A missing new preference means the left navigation is visible and a new star still stores an independent copy. Existing favorite copies, the last folder, layout memory, pin memory, and language survive the update. An update that interrupts a copy uses the same pending-journal rule as an ordinary close.

**Alternatives considered:** A new publication path or a cache wipe on upgrade. Rejected. A wiped cache would look like a speed regression on first open.
