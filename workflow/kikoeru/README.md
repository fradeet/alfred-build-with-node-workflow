# Kikoeru for Alfred

The Alfred functionality migrated from `alfred-workflow-repo/workflows/kikoeru`, originally `fradeet/alfred-kikoeru-workflow`. The original MIT license is retained. See [workflow usage](workflow/README.md) for configuration and keywords.

## Development

Use Node.js 24+ and the pnpm version declared at the repository root. From the root:

```sh
pnpm install
pnpm --filter kikoeru typecheck
pnpm --filter kikoeru test
pnpm --filter kikoeru build
```

The build writes the bundled `cli.mjs`, the project `LICENSE` and `THIRD_PARTY_LICENSES.txt` directly into `workflow/`. Generated files are ignored by Git; run the build before using or exporting the workflow.

Edit workflow nodes, configuration and the embedded readme in Alfred. `workflow/info.plist` is maintained by Alfred and is never copied, generated or rewritten by the build. Synchronization between this directory and Alfred is managed externally by the user; this project does not install, link or synchronize workflows. When ready to share, export the current workflow from Alfred's sidebar using **Export…**.

For source commands, run:

```sh
pnpm --filter kikoeru dev favourite list --status marked --order updated_at --sort desc --output-format alfred
pnpm --filter kikoeru dev work dlsite-id 'https://example.com/work/1234567'
pnpm --filter kikoeru dev --help
pnpm --filter kikoeru dev favourite list --help
pnpm --filter kikoeru dev work dlsite-id --help
```

The list command needs `KIKOERU_API_ENDPOINT`, `KIKOERU_FRONTEND_URL`, `KIKOERU_USERNAME`, `KIKOERU_PASSWORD` and `alfred_workflow_cache` in its environment. Successful lists emit Alfred Script Filter JSON. Work commands emit a DLsite numeric ID. Errors exit with status 1; list errors also emit non-actionable Alfred feedback. `--debug` writes method and API path to stderr without credentials or response bodies.

`favourite list` and `work dlsite-id` are nested Commander subcommands. Commander requires `--status` and `--output-format`, validates option choices and rejects missing or extra arguments before invoking services. Choice lists reuse the API query schema. Work input is normalized by an argument parser; invalid input uses Commander argument errors.

Each Alfred list entry passes its status explicitly, along with `--order updated_at --sort desc --output-format alfred`, matching the original entry scripts. `--order` accepts `release`, `id`, `dl_count`, `price`, `review_count`, `rate_average_2dp`, `nsfw` or `updated_at`; `--sort` accepts `asc` or `desc`. Their defaults are `updated_at` and `desc`. `--output-format` selects the CLI output format; it must be passed explicitly and its only supported value is `alfred`, which emits Alfred Script Filter JSON. The cache directory comes from `alfred_workflow_cache`, and `alfred_debug=1` enables diagnostics automatically.

## Structure

Script nodes with upstream input use External Script (`cli.mjs`) with complete command arguments passed as argv. Favourite items keep the work ID as their default argument for opening Kikoeru; Option–Return outputs `['work', 'dlsite-id', '<id>']`. The browser branch uses a JSON Utility to assemble the same command with the work URL. The CLI requires an explicit subcommand. List Script Filters are workflow entry points and retain inline CLI commands to load data.

- `src/cli.ts`: Commander.js registration and common error handling.
- `src/commands/`: group registration, argument validation and presentation selection.
- `src/services/`: authentication lifecycle, favourites and cover caching, work ID parsing.
- `src/api/`: ky client, endpoints and Zod response schemas.
- `src/alfred/`: typed Script Filter presentation.
- `src/config.ts`, `src/cache.ts`: configuration and atomic cache writes.
- `scripts/`: runtime build; `workflow/`: Alfred-maintained plist, end-user documentation and generated runtime files.
- `tests/`: local mock HTTP integration tests and work command checks.

Register a new command group in `cli.ts`. Keep HTTP details in `api`, business orchestration in `services`, and Alfred data conversion in `alfred`. Split a group into separate files as it grows.

The executable CLI uses `#!/usr/bin/env node`; Node.js 24+ must be available on PATH. No runtime lookup or launcher script is used. Bashly, curl and jq are not required. Quicker and raw JSON modes are omitted. Browser Automation Tasks, keywords, bundle ID and External Trigger IDs are preserved. Pagination is unchanged: the first server page only.

Authentication caches are scoped by normalized API endpoint and username, expire locally after one day, and are validated before reuse. A 401 on a protected request triggers one re-login and retry. Cache files are written atomically with mode `0600`. Covers use the original `sam` image type and up to four concurrent downloads.

Tests use a temporary cache and loopback HTTP server. They verify that building leaves the plist untouched and run a copy of the runtime directory independently of the repository. They do not log in to a real account, synchronize files or modify Alfred's installed workflows.
