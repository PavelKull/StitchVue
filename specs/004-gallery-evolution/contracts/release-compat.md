# Contract: Update compatibility

This feature does not change the release contract in `specs/002-stitchvue-release-auto-update/contracts/release-artifacts.md`.

## Still required on publish

- The same Windows setup executable, signature, and `latest.json` path as today.
- The same GitHub publication workflow. No second publication channel.

## What an update preserves

- Original photos.
- Favorite photo copies already on disk.
- Last folder, layout and zoom memory, panel pin memory, and language.
- Thumbnail cache. The update does not wipe it.

## New preference

- Absent navigation-visibility value means the left block is shown.
- A new star still creates an independent copy.

## Interrupted favorite

If a copy is in progress when the update restarts the app, the pending-journal rule in `contracts/favorite-copy.md` applies. The restart does not report success without a completed copy and does not create a duplicate.
