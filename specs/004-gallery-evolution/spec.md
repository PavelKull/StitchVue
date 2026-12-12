# Feature Specification: Gallery Evolution

**Feature Branch**: `deferred` (working tree is dirty on `docs/portfolio-presentation`; no branch was created)

**Working directory**: `C:\Users\Pavel\Desktop\ImageGrid` (ordinary branch; no worktree — `.cursor/rules/git-branch-workflow.mdc`)

**Created**: 2026-12-12

**Status**: Clarified (2026-12-12). Plan drafted in `plan.md`. `tasks.md` is not created yet.

**Input**: User description: "Keep installed apps updatable without breaking current behavior or the installer and GitHub publish flow. Add a settings checkbox to hide the left navigation. Research, but do not implement, a clearer way to close a full-screen photo. Diagnose slow opens of folders with a couple thousand photos. Show favorite-folder shortcuts at the drive level. Plan a behavior-preserving split of oversized screens and a backend shape that matches the app. Make scroll-to-bottom reach the true end during long loads and keep its busy indicator until the folder is fully ready. Make photo favorites feel immediate, and decide how copies, shortcuts, app close, and overlapping folders should behave."

## Clarifications

### Session 2026-12-12

- Q: Что хранит новая звезда на фото? → A: Отдельная копия в фоне, звезда сразу. Настройки «ярлык или копия» в этой волне нет.
- Q: Как открывать папки, если левая панель выключена? → A: Стартовый экран с ярлыками избранных папок и обычные действия «вверх / открыть папку» в галерее. Край экрана панель не показывает.
- Q: Когда гаснет индикатор на кнопке «вниз»? → A: У каждого фото есть первое годное превью или видимая ошибка. Лимит кэша сам по себе индикатор не гасит.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Update without losing current behavior (Priority: P1)

A person who already uses StitchVue installs a newer build. The app opens on the same terms as before: last place, layout choices, pinned panels, language, and existing favorite photos stay. The way the install package is built and published stays the same.

**Why this priority**: Every later change ships through this update path. A faster or richer build that resets an existing library is a failed release.

**Independent Test**: Install the new build over an existing one that already has a last folder, panel preferences, and favorite photo copies. Confirm those survive and that the publish path for the installer is unchanged.

**Acceptance Scenarios**:

1. **Given** an existing installation with saved preferences and favorite photo copies, **When** the person installs the update, **Then** photos on disk are unchanged, favorite copies remain, and missing new preference keys behave as today's visible navigation and today's favorite behavior.
2. **Given** the current installer build and GitHub publication flow, **When** this wave is released, **Then** that flow still produces and publishes the install package.
3. **Given** an update that arrives while a folder is loading or a favorite is still being stored, **When** the app restarts after the update, **Then** it does not claim a favorite copy succeeded unless the copy is actually present, and it does not create a second copy of the same photo.

---

### User Story 2 - Scroll to the true bottom while a folder is still loading (Priority: P1)

The person opens a large folder and presses the control that jumps to the bottom. The view goes to the bottom of the folder, not merely to the part already drawn. While that downward jump stays active, the view remains at the bottom as more photos appear and as row heights change. The busy mark on that control keeps turning until the folder is ready to use.

**Why this priority**: Long folders are the case the person already hits. A jump that stops halfway makes the control look broken.

**Independent Test**: Open a folder that takes a long time to list. Press the downward jump. Confirm the view stays at the moving bottom, that scrolling up by hand releases it, and that the busy mark ends only when every photo has a first usable preview or a visible failure.

**Acceptance Scenarios**:

1. **Given** a folder whose list is still growing, **When** the person jumps downward, **Then** the view reaches the current bottom and stays at the bottom as later photos and taller rows arrive.
2. **Given** the downward jump is holding the view at the bottom, **When** the person scrolls upward, **Then** the view stops following the bottom.
3. **Given** the person has not pressed the downward jump, **When** more photos appear, **Then** the view does not move itself to the bottom.
4. **Given** the folder is shorter than the window, empty, or the read stops early because the folder cannot be fully read, **When** loading ends, **Then** the busy mark stops and the view rests at the end of what was actually read.
5. **Given** a photo cannot be previewed, **When** the folder otherwise finishes, **Then** that photo counts as finished for the busy mark and stays visibly failed.
6. **Given** the downward jump is active, **When** the person opens another folder, **Then** the previous folder no longer holds the scroll position or the busy mark.

---

### User Story 3 - Turn the left navigation off (Priority: P2)

The person finds a checkbox with the other interface settings and turns the left navigation block off or on. After an update the block stays on until they turn it off. Turning it off does not discard the open folder, the selection, or an open photo.

**Why this priority**: The person asked for a complete hide, separate from the existing edge-peek and pin settings.

**Independent Test**: Toggle the checkbox, restart the app, and confirm the choice persists. With the block hidden, confirm the open photo and the gallery position survive, and confirm a folder can still be opened from the drive-level screen or by the gallery's existing up and open-folder actions. The left edge does not bring the block back.

**Acceptance Scenarios**:

1. **Given** an update on an installation that has no value for this checkbox, **When** the app opens, **Then** the left navigation is visible.
2. **Given** the checkbox is turned off, **When** the person restarts the app, **Then** the left navigation stays hidden.
3. **Given** a folder and a photo are open, **When** the person hides or shows the left navigation, **Then** the photo stays open, the selection stays, and the gallery does not jump to the top.
4. **Given** the left navigation is hidden, **When** the person needs another folder, **Then** they can open it from the drive-level screen, including a favorite-folder shortcut, or by the gallery's existing up and open-folder actions. The left edge does not reveal the hidden block, and no thin strip of favorites and drives remains.

---

### User Story 4 - Favorite folders on the start screen (Priority: P2)

Favorite folders already exist in the left navigation. On the start screen, where drives are listed, those favorites are not visible. The person sees shortcuts to favorite folders at that top level. A shortcut does not create a real folder on a drive and is not the in-album folder that holds favorite photo copies.

**Why this priority**: Hiding the left navigation makes these shortcuts the obvious way back to favorite places.

**Independent Test**: Mark folders as favorites, open the drive-level screen, open a shortcut, and remove a favorite whose folder was renamed or unplugged.

**Acceptance Scenarios**:

1. **Given** one or more favorite folders, **When** the person is at the drive-level screen, **Then** those folders appear there as shortcuts.
2. **Given** no favorite folders, **When** the person is at the drive-level screen, **Then** no fake favorite folder is created on a drive.
3. **Given** a favorite folder was removed, renamed, or is on a drive that is not connected, **When** the person opens its shortcut, **Then** the app shows that the place is unavailable.
4. **Given** the same folder is recorded with different slash styles, **When** shortcuts are shown, **Then** it appears once.

---

### User Story 5 - Immediate photo favorite (Priority: P2)

The person marks a photo as a favorite from the full photo view or from the small control on a thumbnail. The star and the rest of the screen respond at once. Work still in progress stays understandable if the person leaves the folder, marks favorites in another folder, or closes the app.

**Why this priority**: The current copy feels slow. The safe meaning of a favorite photo is already "a separate copy", and changing that meaning is a product decision, not a refactor.

**Independent Test**: Star a photo and confirm the star changes immediately while an independent copy finishes in the background. Start many favorites, switch folders, star more photos, then close the app. Confirm both batches stay distinct, the new folder stays responsive, and a finished favorite is one copy that does not change the original.

**Acceptance Scenarios**:

1. **Given** a readable photo, **When** the person stars it from the photo view or from the thumbnail control, **Then** the star updates immediately and the screen stays usable.
2. **Given** many photos are still being stored as favorites, **When** the person opens another folder and stars photos there, **Then** the first batch continues, the second batch is visibly separate, and the new folder accepts input without waiting for the first batch to finish.
3. **Given** favorite work is unfinished, **When** the person closes the app or applies an update, **Then** the app does not report those photos as successfully kept unless the chosen favorite result is actually complete, and a later launch does not store a second copy of a photo already kept.
4. **Given** the person clears a star while storage of that photo is still in progress, **When** the operation settles, **Then** no partial file is presented as a finished favorite.
5. **Given** a photo is already a favorite, **When** the person stars it again, **Then** the app does not store another copy.
6. **Given** a new star stores an independent copy in the background and this wave adds no shortcut-or-copy setting, **When** an existing installation already has favorite copies, **Then** those copies remain and their stars stay consistent with what is already stored.

---

### User Story 6 - Understand slow folder opens (Priority: P3)

Opening a folder of about two thousand photos takes a long time. This wave identifies which waits are the disk and which waits are the app, before any required speed change. A later speed change may ship only when it does not alter photos, folder-session rules, or existing favorites.

**Why this priority**: The person cannot tell whether the disk is the limit. A code change aimed at the wrong wait will not make the folder feel ready.

**Independent Test**: Open a folder of about two thousand photos from a cold start and again after previews already exist. Record time to first photos, time to a complete list, and time to first usable previews, with the disk wait called out separately.

**Acceptance Scenarios**:

1. **Given** a folder of about two thousand photos, **When** it is opened cold and again with previews already available, **Then** the diagnosis separates listing, ordering, layout, first previews, and remaining previews, and separates disk wait from app wait.
2. **Given** the person leaves the folder while that work continues, **When** another folder opens, **Then** the new folder does not receive the previous folder's photos or previews, and the previous folder does not keep the disk busy for the new one.
3. **Given** a proposed speed change, **When** it is accepted into this wave, **Then** it preserves photo bytes, applies results only to the open folder, and leaves existing favorite copies intact.

---

### User Story 7 - Decide how a full-screen photo can be closed (Priority: P3)

While a photo fills the screen, side hover shows previous and next. It is not obvious that pressing the photo itself can close it. This wave compares familiar approaches and recommends one. It does not change the close behavior yet.

**Why this priority**: The person asked for a thought-through recommendation before any control is added.

**Independent Test**: Review the recommendation against zoomed photos, first and last photos, touch without hover, a light and a dark photo, and a photo with another dialog open. Confirm no close-control change shipped.

**Acceptance Scenarios**:

1. **Given** this wave is complete, **When** the person looks for the close-behavior change, **Then** the current close behavior is unchanged and a written recommendation covers a visible close mark, a hint that pressing the photo closes it, and at least one further familiar pattern.
2. **Given** the recommendation, **When** it discusses a zoomed or dragged photo, the first or last photo, touch input, contrast on light and dark photos, and an open dialog, **Then** each case says whether the photo would close.

---

### User Story 8 - Readable structure without behavior change (Priority: P3)

Oversized screens are split so a person can read a unit in one sitting, shared behavior lives once, and the frontend follows the app's existing layering. The backend is described as it is and as it should be for a photo viewer, organized by responsibility. This work does not change what the person sees or what happens to files.

**Why this priority**: New behavior is unsafe to add inside screens that are already too large to check, but the split itself must not become a behavior change.

**Independent Test**: Compare favorite stars, folder order, scroll position, and which folder's results appear before and after a structure-only slice. Confirm they match.

**Acceptance Scenarios**:

1. **Given** a structure-only slice, **When** it is reviewed, **Then** visible behavior, photo bytes, and favorite results match the previous build, and a typical split unit is about 800 lines.
2. **Given** a behavior change from another story in this spec, **When** it is delivered, **Then** it is not hidden inside a structure-only slice.

---

### Edge Cases

- An update starts while favorite storage or a folder load is in progress. Restart must not create a duplicate favorite or report a missing copy as success.
- A saved settings file has no key for the new navigation checkbox. The left navigation stays visible.
- The existing edge-peek and "remember pinned panels" settings stay in force when the new checkbox is on. The new checkbox, once off, hides the whole left block rather than acting as a third pin mode.
- Hiding the left navigation changes the gallery width. The open folder, selection, and open photo remain. Scroll-to-bottom follows the new bottom if a downward jump is already active.
- The downward jump is animated while the folder is still growing. When the animation ends, the view is brought to the bottom that exists then.
- Small pointer jitter and the app's own scroll updates do not cancel the downward hold. An intentional upward scroll does.
- The busy mark stays on the same control when its arrow flips to point upward because the view is already at the bottom.
- A sharper preview after the first usable preview does not keep the busy mark running.
- A folder of zero photos ends the busy mark when the read finishes.
- A read that stops on permissions or a disconnected drive ends the busy mark at the end of what was read and shows that the read failed.
- Favorite folder shortcuts at drive level never create a directory on a drive and never take the place of the in-album folder that stores favorite photo copies.
- A favorite folder path that is offline, too long, or denied still has a visible unavailable state.
- Starring from the photo view and from the thumbnail for the same photo produces one result.
- One very large photo does not stop the person from starring later photos.
- The person clears a star while that photo is still being stored. No partial file remains labeled as a finished favorite.
- Disk full, a locked file, a too-long path, or a source on another drive can fail part of a batch. Photos already stored stay stored. The screen does not claim the whole batch succeeded.
- This wave does not add a shortcut-or-copy setting. Existing favorite copies stay as independent copies.
- A hard link is not an allowed favorite mode, because editing the favorite would change the original.
- A shortcut is not the original file. Copying the shortcut does not copy the photo bytes unless the person explicitly asks to copy the originals.
- Closing the app, shutting the computer down, or sleeping during favorite storage must leave a later launch able to finish or discard incomplete work without a second copy.
- Structure-only work does not change thumbnail order, session rules, or favorite safety.
- Viewer close research does not change the product. Zoom, drag-versus-click, first and last photo, touch, contrast, and an open dialog stay documented as cases the recommendation must answer.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: An update MUST preserve existing photos, existing favorite photo copies, the last folder, layout and zoom memory, panel pin memory, and language.
- **FR-002**: The installer build and GitHub publication flow MUST stay the same as today.
- **FR-003**: A missing new preference MUST behave as today's product: left navigation visible, and a new photo favorite is an independent copy completed in the background.
- **FR-004**: Settings MUST offer a checkbox, in the same form as the other interface checkboxes, that shows or completely hides the left navigation block. The default MUST be shown.
- **FR-005**: While the left navigation is hidden, the person MUST still be able to open folders from the drive-level screen, including favorite-folder shortcuts, and by the gallery's existing up and open-folder actions. The left edge MUST NOT reveal the hidden block, and a thin strip of favorites and drives MUST NOT remain.
- **FR-006**: Showing or hiding the left navigation MUST NOT close an open photo, clear the current selection, or move the gallery to the top.
- **FR-007**: After a downward jump, the view MUST stay at the bottom of the folder while the list grows and while row heights change, until the person scrolls up. Photos arriving without that jump MUST NOT pull the view to the bottom.
- **FR-008**: The busy mark on the jump control MUST continue until every photo in the open folder has a first usable preview or a visible failure. A cache limit MUST NOT end the mark while any photo still lacks that first preview or failure.
- **FR-009**: A photo that cannot be previewed MUST count as finished for the busy mark and MUST remain visibly failed. A sharper preview after the first usable preview MUST NOT keep the mark running.
- **FR-010**: An empty folder, a folder shorter than the window, or a read that stops early MUST end the busy mark. The bottom MUST be the end of what was actually read, and a failed read MUST be visible.
- **FR-011**: Opening another folder MUST cancel the previous downward hold and MUST show the busy mark only for the folder now open.
- **FR-012**: Favorite folders MUST appear as shortcuts on the drive-level screen. Showing them MUST NOT create a real folder on a drive and MUST NOT replace the in-album folder that stores favorite photo copies.
- **FR-013**: A favorite folder that is missing, renamed, offline, or not permitted MUST show an unavailable state. The same folder MUST appear once even if its path was recorded with different slash styles.
- **FR-014**: Starring a photo from the full view or from a thumbnail MUST update the star immediately and MUST keep the screen usable. A new star MUST store an independent copy completed in the background and MUST NOT change the original. This wave MUST NOT add a setting that stores a shortcut instead of a copy. Existing favorite copies MUST remain.
- **FR-015**: Closing the app or applying an update during favorite work MUST NOT report success without a completed result and MUST NOT store a second copy of a photo that was already kept. A later launch MUST finish or discard incomplete work without duplicating a completed favorite.
- **FR-016**: Favorite work started in one folder MUST continue after the person opens another folder and stars photos there. The two batches MUST stay distinct. Results from the folder that is no longer open MUST NOT appear as photos of the folder that is open. The open folder MUST accept input while the earlier batch continues.
- **FR-017**: Clearing a star while that photo is still being stored MUST NOT leave a partial file presented as a finished favorite.
- **FR-018**: Starring a photo that is already a favorite MUST NOT store another copy. One large photo MUST NOT block starring later photos.
- **FR-019**: Before this wave requires a speed change for large folders, it MUST record a diagnosis that separates listing, ordering, layout, first previews, and remaining previews, and separates disk wait from app wait, on a cold open and on an open where previews already exist, for a folder of about two thousand photos.
- **FR-020**: Any speed change accepted from that diagnosis MUST preserve photo bytes, apply results only to the folder that is open, and leave existing favorite copies intact.
- **FR-021**: This wave MUST deliver a written recommendation for closing a full-screen photo, covering a visible close mark, a hint that pressing the photo closes it, and at least one further familiar pattern, including zoom, drag versus click, first and last photo, touch, light and dark photos, and an open dialog. This wave MUST NOT change the close behavior.
- **FR-022**: Structure-only work MUST preserve visible behavior and file results. A typical readable unit SHOULD be about 800 lines. Frontend structure MUST follow the app's existing layering. Backend structure MUST stay organized by responsibility. A behavior change from this spec MUST NOT be delivered as part of a structure-only slice.
- **FR-023**: A hard link MUST NOT be offered as a favorite mode. A shortcut MUST NOT be treated as a copy of the original bytes.

### Key Entities

- **Navigation visibility**: The saved choice to show or hide the whole left navigation block. Absent value means shown.
- **Folder favorite shortcut**: A pointer to a folder the person marked in navigation, shown at the drive-level screen. It is not a directory created on a drive and not a photo copy.
- **Photo favorite**: The star on a photo plus one independent copy that does not change the original. The star may show before the copy finishes. A shortcut is not a photo favorite in this wave.
- **Downward hold**: The state after a downward jump, during which the view sticks to the moving bottom until the person scrolls up or opens another folder.
- **Folder readiness**: Every photo in the open folder has a first usable preview or a visible failure. A failed preview is a finished item. A sharper preview is not required. A cache limit does not by itself mean the folder is ready.
- **Favorite batch**: The set of photo-favorite operations started in one folder. A second folder starts a separate batch. Incomplete items survive app close only as unfinished work, never as a second completed copy.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On an existing installation, after the update, the last folder, saved layout choices, language, and every previously stored favorite copy are still present. Zero original photos are modified by the update itself.
- **SC-002**: The installer is still produced and published by the current release flow, with no new publication path required for this wave.
- **SC-003**: In a folder that is still loading, a downward jump leaves the view within one screen of the true bottom after each growth of the list or row heights, until the person scrolls up.
- **SC-004**: The jump control's busy mark stays active until every photo in the open folder has a first usable preview or a visible failure, and it is inactive once that is true, including when individual photos have failed, when only sharper previews remain, and when a cache limit has stopped further work before those first previews exist.
- **SC-005**: With the left navigation hidden, the person can open a favorite folder and the previously open photo in under 5 seconds of familiar navigation, without the gallery jumping to the top.
- **SC-006**: Starring a photo changes the star in under 1 second even while older favorite work is unfinished, and the open folder still accepts the next star during that time.
- **SC-007**: After closing the app in the middle of 50 photo favorites and launching again, completed favorites are not duplicated, and incomplete ones are either finished once or visibly not finished. The test uses copies of fixture photos, never the person's real library.
- **SC-008**: A cold open and a warm open of a folder of about two thousand photos each produce a written diagnosis with separate times for listing, first photos on screen, and first usable previews, plus a statement of whether the disk or the app dominated the wait.
- **SC-009**: The full-screen close recommendation answers all six cases in FR-021, and the shipped close behavior is unchanged in this wave.
- **SC-010**: A structure-only slice leaves favorite results, folder order, and which folder's photos are on screen unchanged, and a typical new or split unit is about 800 lines.

## Assumptions

- People who already have the app installed are the primary audience. A clean install is not the compatibility case under test.
- A new photo favorite is an independent copy that does not change the original. The star updates immediately. This wave does not add a shortcut mode.
- The left navigation checkbox is off only when the person turns it off. Edge-peek and pin memory remain separate settings and do not override a full hide.
- Scroll-up cancels the downward hold. The view does not stick to the bottom against an intentional upward scroll.
- App close during favorite work shows unfinished work on the next launch and completes or discards it without a second copy. A silent copy after the window is gone is not assumed, because the operating system can stop the app on shutdown.
- Favorite-folder shortcuts and photo-favorite copies stay different concepts and keep their current names in the interface so they are not mixed up.
- Speed work is diagnosis first. A code change is in scope only after the diagnosis shows an app wait that can be reduced without breaking FR-020.
- Viewer close implementation is out of this wave. The deliverable is the recommendation.
- Structure work is planned and sliced so behavior stays stable. It is not a license to rewrite thumbnail ordering or favorite storage.
- Research and planning in this wave do not by themselves authorize edits to application source, photo libraries, or the live database.
- Hard links are rejected. Shortcuts do not count as original-file copies.
