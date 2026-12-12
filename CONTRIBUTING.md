# Contributing to StitchVue

Thanks for helping improve StitchVue. Bug reports, documentation fixes, and focused pull requests are welcome.

## Before you start

- Search existing [issues](https://github.com/PavelKull/StitchVue/issues) and pull requests. For a large change to file operations, the library database, or updates, open an issue first to agree on the behavior.
- Read the [development guide](docs/DEVELOPMENT.md) for Windows prerequisites, commands, and the code map.
- Use synthetic or freely shareable images in tests and screenshots. Do not commit private photo libraries, personal file paths, credentials, or generated build output.

## Make a change

1. Create a branch from current `main`.
2. Keep the change focused and update the relevant documentation when behavior or an IPC contract changes.
3. Run the checks described in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). If a check cannot run on your machine, explain that in the pull request.
4. Open a pull request describing the behavior, how you verified it, and any remaining limitations. Add screenshots for visible UI changes.

Changes to favorites, the local trash, or other file operations need particular care: test that originals are not moved, overwritten, or removed without the user's explicit action. The current invariants are indexed in [docs/INVARIANTS.md](docs/INVARIANTS.md).

For vulnerabilities, follow [SECURITY.md](SECURITY.md) instead of filing a public issue.
