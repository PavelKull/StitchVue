# StitchVue

[![CI](https://github.com/PavelKull/StitchVue/actions/workflows/ci.yml/badge.svg)](https://github.com/PavelKull/StitchVue/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/PavelKull/StitchVue)](https://github.com/PavelKull/StitchVue/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

**Windows photo gallery designed for large local image folders.**  
Built with **Tauri 2**, **Rust**, **React**, and **TypeScript**.

[**Download the latest release**](https://github.com/PavelKull/StitchVue/releases/latest) · [User guide](./docs/USER_GUIDE.md) · [Engineering notes](./docs/ENGINEERING.md)

![StitchVue mosaic gallery with sidebar](docs/screenshots/mosaic.png)

StitchVue combines a virtualized gallery, background thumbnail generation, an on-disk cache, favorites, a local Deleted folder, and an integrated viewer. Browsing does not move your photos. Favorites and deletion are explicit file operations inside the opened photo folder; the app's SQLite database and generated cache are stored separately under `%LOCALAPPDATA%\StitchVue\`.

## Screenshots

**Columns layout**

![Columns layout](docs/screenshots/Columns.jpg)

**Multi-select in the grid**

![Multi-select in grid](docs/screenshots/select.jpg)

**Integrated image viewer**

![Image viewer](docs/screenshots/one-image.jpg)

**Settings**

![Settings](docs/screenshots/settings.jpg)

## Engineering highlights

These are the hard parts the UI alone does not show. Short walkthrough: [`docs/ENGINEERING.md`](./docs/ENGINEERING.md). Module map: [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

| Challenge | Approach |
|-----------|----------|
| Keep DOM work bounded while scrolling large folders | Virtualized gallery; only the viewport (plus a small overscan) mounts tiles |
| Keep the UI responsive while decoding thumbnails | Rust background pipeline with prioritized workers; frontend batches `thumbnail-ready` updates |
| Avoid wrong images after fast folder switches | Monotonic directory `session` on both sides; stale IPC events are dropped (`directorySession`) |
| Survive reopen without re-decoding everything | SQLite-backed thumbnail cache keyed by path + size + mtime |
| Favorites without blocking the grid | Optimistic UI with rollback; file ops claim/complete on the Rust side |

```mermaid
flowchart LR
  UI["React gallery"] -->|"begin_directory_session"| Pipe["Rust Pipeline"]
  Pipe -->|"images-batch / metadata / thumbs"| UI
  Pipe --> Cache["SQLite + disk thumbs"]
  UI -->|"session guard"| Filter["Drop stale events"]
```

## Features

- **Browse** — navigate local folders in Mosaic, Grid, or Columns view; sort by filename or file modification date.
- **Thumbnails** — generate previews in the background and reuse a disk cache indexed by SQLite.
- **Image formats** — recognize common formats plus HEIC/HEIF, AVIF, and many RAW extensions; see the [format notes](./docs/USER_GUIDE.md#supported-files) for limits.
- **Favorites** — copy selected images to a managed folder beside the originals. Removing a favorite copy does not provide an in-app Undo; recovery depends on the action taken, often through the Windows Recycle Bin.
- **Deleted** — move images to a local service folder instead of permanently deleting them; restore them from the app.
- **Viewer and settings** — view images, rotate their display, adjust cache settings, and choose from English, Russian, German, and Simplified Chinese.

## System requirements (Windows)

- **OS:** Windows 10 or later (64-bit)
- **Runtime:** [Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/). If it is missing, the default [Tauri Windows installer](https://v2.tauri.app/distribute/windows-installer/#webview2-installation-options) downloads its bootstrapper, which requires an internet connection.
- **Architecture:** x64

## Install

1. Open the [latest release](https://github.com/PavelKull/StitchVue/releases/latest) (or browse [all releases](https://github.com/PavelKull/StitchVue/releases)).
2. Download the **NSIS** setup executable (`.exe`).
3. Run the installer and launch StitchVue from the Start menu.

The app checks published **Latest** releases for signed updates on launch and from **Settings → About → Check for updates**. Installation starts only after you click **Update**.

## First steps

1. Click **Open** to choose a photo folder, or drop a folder or supported image from Explorer onto the app. Subfolders are navigated separately; the gallery does not recursively combine all images below a folder.
2. Select **Mosaic**, **Grid**, or **Columns** in the bottom bar. Use **Date** or **Name** to change the order.
3. Select photos to add copies to **Favorites** or move originals to **Deleted**. See the [user guide](./docs/USER_GUIDE.md) before moving or removing files.

## Report bugs

- **In the app:** Settings → About → open the GitHub issues link.
- **On GitHub:** [New issue](https://github.com/PavelKull/StitchVue/issues/new).

Please include Windows version, app version, and steps to reproduce when you can.

For setup and recovery help, see [Support](./SUPPORT.md). For a private security report, see [Security](./SECURITY.md).

Maintainer working journal (not a release QA checklist): [`docs/stabilization/BUGS.md`](./docs/stabilization/BUGS.md).

## Where files are stored

StitchVue keeps cache and databases under:

```text
%LOCALAPPDATA%\StitchVue\
```

This folder holds the thumbnail cache and `stitchvue.db` (library paths, cache index, and related metadata). UI preferences are saved locally by the embedded webview. Photo files remain in the library during browsing. **Favorites copies and Deleted files are placed in service folders inside the opened photo folder**, not in the cache directory. See [file locations and recovery](./docs/USER_GUIDE.md#favorites-deleted-and-file-locations).

## Run (development)

```text
npm ci
npm run tauri dev
```

Install the [Windows development prerequisites](./docs/DEVELOPMENT.md#prerequisites) first. The first launch compiles Rust and can take several minutes. Checks used in CI: `npm run typecheck`, `npm run i18n-check`, `npm test`, `cargo test --manifest-path src-tauri/Cargo.toml --locked`.

## Documentation

| Doc | Purpose |
|-----|---------|
| [`docs/USER_GUIDE.md`](./docs/USER_GUIDE.md) | First use, formats, file locations, recovery, and troubleshooting |
| [`docs/ENGINEERING.md`](./docs/ENGINEERING.md) | Portfolio-oriented case study (problems → decisions → how to verify) |
| [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) | Module map and data flows |
| [`docs/INVARIANTS.md`](./docs/INVARIANTS.md) | Business invariants |
| [`docs/IPC.md`](./docs/IPC.md) | Tauri commands and events |
| [`docs/DEVELOPMENT.md`](./docs/DEVELOPMENT.md) | Scripts, layout, tests |
| [`docs/INDEX.md`](./docs/INDEX.md) | Current guides, references, and historical reports |

Contributions: [`CONTRIBUTING.md`](./CONTRIBUTING.md). Support: [`SUPPORT.md`](./SUPPORT.md). Security reports: [`SECURITY.md`](./SECURITY.md).

## License

MIT — see [`LICENSE`](./LICENSE).

## Releases (maintainers)

Current maintainer procedure: [`docs/release/RELEASING.md`](./docs/release/RELEASING.md). Tag pushes (`v*`) run the [release workflow](./.github/workflows/release.yml), which creates a draft for review; every PR/push to `main` runs [CI](./.github/workflows/ci.yml).
