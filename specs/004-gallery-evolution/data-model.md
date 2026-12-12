# Data Model: Gallery Evolution

No new SQLite tables and no new favorite mode in this wave. Fields below are product state. Existing copy records and the file-operation journal stay the system of record for bytes.

## Navigation visibility

| Field | Meaning |
|-------|---------|
| shown | Left block is visible. This is the value when the preference is missing. |
| hidden | Left block is fully hidden. Edge peek does not show it. |

Transition: the person toggles the interface checkbox. Restart keeps the saved value. Hiding does not clear the open folder, the selection, or an open photo.

Separate existing state that must not be overwritten: edge-peek on/off, remembered pin.

## Folder favorite shortcut

A pointer to a folder already marked favorite in navigation. Shown on the drive-level screen.

| Rule | Meaning |
|------|---------|
| Identity | One shortcut per folder path after slash-style normalization. |
| Not a directory | Showing the shortcut does not create a folder on a drive. |
| Not a photo copy | It is not the in-album folder that stores favorite photo copies. |
| Unavailable | Missing, renamed, offline, or not permitted. The shortcut stays visible as unavailable. |

## Photo favorite

| Field | Meaning |
|-------|---------|
| star shown | Immediate desired state. May be on before the copy exists. |
| copy | One independent file. The original is unchanged. |
| status | pending, completed, or failed. Pending is not success. |
| operation id | The in-flight copy. Resume reuses this id. |

Transitions:

1. Star on → star shows, status pending, copy starts.
2. Copy and journal finish → status completed. One file.
3. Copy fails → star returns to the previous confirmed state. No partial file is labeled finished.
4. Star off while pending → copy is cancelled or the partial result is discarded. No finished favorite remains.
5. Star on when a completed copy already exists → no second copy.
6. App close while pending → next launch completes that operation once or leaves it visibly unfinished. It does not create a second completed copy.

A second folder starts a separate batch. Events from the folder that is no longer open do not become photos of the open folder.

## Downward hold

| Field | Meaning |
|-------|---------|
| off | Default. New photos do not pull the view to the bottom. |
| holding | After a downward jump. The view sticks to the bottom as the list and row heights grow. |
| released | The person scrolled up, or another folder opened. |

The hold also ends once the view is at the bottom and folder readiness is true. Ending early because header geometry is ready is not allowed.

## Folder readiness

Ready when every photo in the open folder has a first usable preview or a visible failure.

| Does not mean ready | Why |
|---------------------|-----|
| Cache limit reached | Previews may still be missing. |
| List finished | Row heights and first previews may still be pending. |
| Sharper preview still running | The first usable preview is enough. |
| Empty folder | Ready when the read finishes. |
| Read stopped early | Ready for what was read, and the failure is visible. |

Opening another folder resets readiness to that folder only.

## Update payload

The published installer set is unchanged from `specs/002-stitchvue-release-auto-update`. This feature adds no new required release asset.
