# Quickstart: Gallery Evolution

Validation guide only. Do not point tests at a real photo library or the live app database. Use fixture copies.

Planning does not authorize source edits. Each code-changing slice still needs a sealed task.

## Preconditions

- Checkout: `C:\Users\Pavel\Desktop\ImageGrid`
- Git branch was not created for this feature. The tree was dirty on `docs/portfolio-presentation`.
- Spec decisions are in `spec.md` under Clarifications, session 2026-12-12.

## 1. Busy mark does not end on cache limit

Targeted test for folder thumbnail pending, after the readiness rule is implemented:

```text
npm test -- src/features/gallery/lib/thumbnails/folderThumbnailsPending.test.ts
```

Expected: a cache limit with photos still lacking a first preview keeps the jump-control mark active. A visible failure counts as finished. A sharper preview does not keep the mark active.

## 2. Downward hold follows the true bottom

Targeted test for the scroll jump, after the hold rule is implemented:

```text
npm test -- src/features/gallery/model/viewport/useGalleryScrollJump.test.ts
```

Expected: the hold remains while row height grows after header geometry is complete, releases on an upward scroll, and does not treat an app-driven scroll update as that release. Changing folder clears the hold.

## 3. Favorite copy does not double and does not claim early success

```text
cargo test favorites_copy_recovery --
```

Expected: an interrupted copy resumes from the pending journal once, or stays visibly unfinished. A completed copy is not duplicated. The original fixture file is unchanged.

UI expectation, checked with the favorites overlay tests already next to `src/features/favorites`: the star shows before the copy returns, and a failed copy rolls that star back without dropping an unrelated path.

## 4. Manual smoke after a behavior slice

Seen in the dev app on 2026-12-12: a folder of photos opened and the pictures appeared. The left-navigation checkbox was turned off, the app was restarted, the block stayed hidden, and the left edge did not bring it back while the edge-peek checkbox stayed on. That checkbox was left off after the check. Not yet run: the jump button on a slow folder, starring several photos across a restart, and hiding the navigation while a photo is open.

Use a fixture folder of about twenty photos, then, separately, a folder of about two thousand only for the diagnosis below.

- Turn the left navigation off, restart, confirm it stays off, open a favorite folder from the drive-level screen, confirm the left edge does not bring the block back.
- Turn it on again and confirm edge-peek and pin memory were not cleared.
- Open a slow folder, press the downward jump, confirm the view stays at the bottom as more photos appear, scroll up and confirm it stops following.
- Confirm the busy mark is still turning while any fixture photo lacks a first preview, and that it stops when each photo has a preview or a visible failure.
- Star several photos, switch folder, star more, close the app, reopen. Confirm one copy each and no star on a failed or partial copy.
- Hide the navigation while a photo is open. Confirm the photo and the selection remain.

## 5. Diagnosis of a large folder (no code change)

Later speed checks use `E:\Последнее на разбор\DJI_002` and only read it. Nothing in that folder is created, renamed, or deleted. Before each repeat, clear the app thumbnail and size cache for that folder and drop the system file cache, so the open is a first open again. Recorded numbers are in `research.md` section 5. Do not change the thumbnail scheduler from this note alone.

## 6. Update

Recorded 2026-12-12. A fixture preference file without the navigation key still loads with the left navigation shown, and a saved last folder, layout, and zoom stay beside it. Test: `keeps a saved last folder when an older preference file has no navigation key`. The NSIS config has no hook that deletes `%LOCALAPPDATA%\StitchVue\`. `Setup.exe` was not installed over a live or fixture profile, so survival of favorite copies on disk was not observed in an installer run.

## 7. Structure slice

After a pure move, rerun the tests from sections 1–3 and the smoke from section 4. Visible results match the pre-move build. The move contains none of the behavior changes from sections 1–3.
