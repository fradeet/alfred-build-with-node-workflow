# Kikoeru for Alfred

The Alfred functionality migrated from `alfred-workflow-repo/workflows/kikoeru`, originally `fradeet/alfred-kikoeru-workflow`. The original MIT license is retained. See [workflow usage](workflow/README.md) for configuration and keywords.

## Development

Use Node.js 26+ and the pnpm version declared at the repository root. From the root:

```sh
pnpm install
pnpm --filter kikoeru typecheck
pnpm --filter kikoeru test
pnpm --filter kikoeru package
```

The package command runs on macOS and writes `dist/Kikoeru.alfredworkflow`. It bundles dependencies, stages runtime files under `dist/package`, validates the plist and includes third-party license notices. Open the archive in Alfred to install it. No installed workflows are changed by the build.

For source commands, run:

```sh
pnpm --filter kikoeru dev favourite list --status marked
pnpm --filter kikoeru dev work dlsite-id 'https://example.com/work/1234567'
pnpm --filter kikoeru dev --help
```

The list command needs `KIKOERU_API_ENDPOINT`, `KIKOERU_FRONTEND_URL`, `KIKOERU_USERNAME`, `KIKOERU_PASSWORD` and `alfred_workflow_cache` in its environment. Successful lists emit Alfred Script Filter JSON. Work commands emit a DLsite numeric ID. Errors exit with status 1; list errors also emit non-actionable Alfred feedback. `--debug` writes method and API path to stderr without credentials or response bodies.

## Structure

- `src/cli.ts`: cac registration and common error handling.
- `src/commands/`: group registration, argument validation and presentation selection.
- `src/services/`: authentication lifecycle, favourites and cover caching, work ID parsing.
- `src/api/`: ky client, endpoints and Zod response schemas.
- `src/alfred/`: typed Script Filter presentation.
- `src/config.ts`, `src/cache.ts`: configuration and atomic cache writes.
- `scripts/`: build and packaging; `workflow/`: plist, launcher and end-user documentation.
- `tests/`: local mock HTTP integration tests and work command checks.

Register a new command group in `cli.ts`. Keep HTTP details in `api`, business orchestration in `services`, and Alfred data conversion in `alfred`. Split a group into separate files as it grows.

The runtime no longer requires Bashly, curl or jq. Bash is used only to locate Node.js and launch the CLI. Quicker and raw JSON modes are omitted. Browser Automation Tasks, keywords, bundle ID and External Trigger IDs are preserved. Pagination is unchanged: the first server page only.

Authentication caches are scoped by normalized API endpoint and username, expire locally after one day, and are validated before reuse. A 401 on a protected request triggers one re-login and retry. Cache files are written atomically with mode `0600`. Covers use the original `sam` image type and up to four concurrent downloads.

Tests use a temporary cache and loopback HTTP server. They do not log in to a real account or modify Alfred's installed workflows.
