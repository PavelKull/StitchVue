# StitchVue documentation

Start with the guide for your task. The current application version is defined by `package.json`, `src-tauri/Cargo.toml`, and `src-tauri/tauri.conf.json`; historical reports below describe the state on their stated dates.

## Using StitchVue

| Guide | Contents |
|-------|----------|
| [Project README](../README.md) | Overview, download, screenshots, and system requirements |
| [User guide](USER_GUIDE.md) | First use, supported formats, favorites, local trash, data locations, updates, and troubleshooting |
| [Latest release](https://github.com/PavelKull/StitchVue/releases/latest) | Current installer, updater assets, and release notes |
| [GitHub Issues](https://github.com/PavelKull/StitchVue/issues) | Public bug reports and feature requests |

## Developing and maintaining

| Guide | Contents |
|-------|----------|
| [Development](DEVELOPMENT.md) | Windows prerequisites, commands, tests, and repository layout (Russian) |
| [Engineering case study](ENGINEERING.md) | Design decisions and evidence for engineers (English) |
| [Architecture](ARCHITECTURE.md) | Module map and data flows (Russian) |
| [IPC](IPC.md) | Tauri commands, events, and contract pointers (Russian) |
| [Invariants](INVARIANTS.md) | Business invariants and verification status (Russian) |
| [Releasing](release/RELEASING.md) | Current release procedure (Russian) |
| [Refactoring index](refactoring/INDEX.md) | Refactoring process, task handoffs, and archives (Russian) |

## Historical and working records

These records support investigation; they are not release notes or a statement of the current build's quality.

- [Release readiness audit](release/RELEASE_READINESS_AUDIT.md) and [foundation report](release/RELEASE_FOUNDATION_REPORT.md) are snapshots from 17 October 2026.
- [Stabilization bug journal](stabilization/BUGS.md) is a maintainer backlog. Check individual status and later releases before treating an entry as current.
- [Specifications](../specs/) record feature plans, contracts, and implementation tasks; an unchecked task is not by itself a verified defect in the latest release.
- [Favorites audit](audit/favorites/AUDIT_SUMMARY.md), [performance investigation](performance/FAVORITES_COPY_PERFORMANCE_REPORT.md), and [adaptive UI records](adaptive-ui/AUDIT.md) are scoped investigations and should be read with their dates and status notes.
