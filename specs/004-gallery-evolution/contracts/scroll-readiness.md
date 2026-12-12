# Contract: Downward jump and folder readiness

## Downward jump

- The view moves to the bottom of the folder that exists now, then stays at the bottom while the list grows and while row heights change.
- The hold survives the end of the jump animation if the bottom moved during the animation.
- An intentional upward scroll releases the hold.
- Pointer jitter and scroll updates made by the app do not release the hold.
- Photos that arrive while the hold is off do not move the view to the bottom.
- Opening another folder releases the hold.

## Busy mark on the same control

The mark stays on while any photo in the open folder lacks a first usable preview and lacks a visible failure.

The mark ends when:

- every photo has a first usable preview or a visible failure, or
- the folder has no photos and the read has finished, or
- the read stops early, the view is at the end of what was read, and the failure is visible.

The mark does not end only because:

- a cache limit stopped further background previews, or
- a sharper preview after the first usable one is still running, or
- the arrow on the control has flipped to point upward.

A failed preview remains visibly failed.

## Session

The mark and the hold show the open folder only. A previous folder's progress is ignored.
