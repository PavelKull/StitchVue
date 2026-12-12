# Contract: Immediate star, background copy

Existing command `run_file_operation` with copy-to-local-favorites remains the copy contract. This wave adds no shortcut command and no hard-link command.

## Click

- From the full photo view or from the thumbnail control.
- The star shows the desired state in under a second.
- The screen accepts another star in another folder while earlier copies continue.
- One large file does not block later stars from updating.
- Starring from both places for the same photo yields one result.

## Copy

- The original is not modified, moved, or overwritten.
- One completed favorite is one independent copy.
- Starring an already completed favorite does not create a second copy.
- Success is visible only after the copy and its journal record are complete.
- Failure rolls the star back and does not present a partial file as finished.
- Clearing the star while the copy is in progress leaves no finished favorite.

## Two folders

- Each folder has its own batch.
- Results from the folder that is no longer open do not appear as photos of the open folder.
- Both batches remain distinguishable while they run.

## Close and update

- A pending copy is resumed on the next launch under the same operation, or left visibly unfinished.
- Resume does not start a second copy of a photo that already completed.
- Shutdown may stop the process. A silent copy with no window is not required.

## Existing libraries

- Copies already stored stay stored.
- Their stars stay consistent with those copies.
