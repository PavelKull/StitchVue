---
name: implement-feature
description: Implements one StitchVue feature as a small vertical slice. Use when adding or changing app functionality, starting a development stage, or when the user asks to implement a gallery, cache, scanner, thumbnail, sidebar, viewer, or settings feature.
---

# Implement feature

One task, one independently testable slice. Do not implement the whole app, the next stage, or unrelated files.

Git: work only in `C:\Users\Pavel\Desktop\ImageGrid` on an ordinary task branch (`.cursor/rules/git-branch-workflow.mdc`). Never create worktrees or alternate checkouts unless the owner explicitly approves that exception.

## Scope limits

- Use the user's requested behavior and the matching feature spec under `specs/`. Check relevant boundaries in `docs/ARCHITECTURE.md`, `docs/IPC.md`, and `docs/INVARIANTS.md`. Surface conflicting requirements before implementation.
- Keep the change within the requested feature scope.
- No abstraction "for later": no generic repository, service layer, event bus, plugin system, universal image pipeline, queue framework, `BaseManager` / `BaseService`, or universal React wrappers. Concrete implementation first; abstract only after real repetition
- A spec performance target is not automatically an acceptance test for this task. A benchmark blocks only when its stage is implemented, a reproducible benchmark exists, and the spec requires that number for this path

## Workflow

1. For a Spec Kit feature, read the matching section of its `spec.md` and the relevant item in `tasks.md` when present. For a standalone change, use the requested acceptance criteria.
2. Search the repo for the symbol, filename, and existing call sites before opening files.
3. For application source, contract, or user-data changes, follow constitution Principle IV and the approved sealed TASK in `docs/refactoring/TASK_HANDOFF.md`. A Spec Kit slice goes through `speckit-implement`. List the minimum files. Rust owns filesystem, scan, metadata, decode, thumbnails, cache, SQLite, and background jobs. React renders.
4. If the work is non-trivial, follow `dependency-evaluator` before new code or installs.
5. Write a short plan: behavior, files, dependency decision. Do not write an essay.
6. Implement the smallest version that completes the slice: command → bridge → minimal UI → check. Gallery must not load original images. New or changed code comments — Russian only (`.cursor/rules/code-comments.mdc`).
7. Run the checks that exist. If `package.json` or `src-tauri/Cargo.toml` is missing, say so. Do not invent a test framework inside the feature.
8. Review `git diff`. Revert accidental edits.
9. When implementing a tracked Spec Kit task, mark its entry in the feature's `tasks.md` complete after verification.

## Checks

Run what the repo actually has:

```text
npm run typecheck
npm test
cargo check --manifest-path src-tauri/Cargo.toml
cargo test --manifest-path src-tauri/Cargo.toml
```

Skip a command when its manifest or script is absent. Report the skip.

## Compile failure

Read the error, find the source, make one small fix, rerun. After three failed attempts on the same error, stop. Record Observed, Tried, Result, Hypothesis. Do not keep changing random files.

## Done reply

```text
Implemented:
Changed:
Verified:
Next:
```

Do not paste the new code back to the user. Commit only when the user asks.
