# Kikoeru

Browse your Kikoeru favourites and open works in Kikoeru or DLsite.

## Requirements

- Alfred Powerpack and the Automation Tasks used for browser tab access.
- Node.js 26 or later. Standard Homebrew locations are detected automatically; otherwise set **Node.js Path** to the absolute executable path.
- A running Kikoeru server and account.

## Configuration

Set **API Endpoint URL** (for example `https://kikoeru.example/api`), **Frontend URL**, **Username** and **Password** in the workflow configuration. These values are stored by Alfred; keep user preferences private.

## Usage

| Keyword | List |
| --- | --- |
| `kkf1` | Marked |
| `kkf2` | Listening |
| `kkf3` | Listened |
| `kkf4` | Replay |
| `kkf5` | Postponed |

Type a list keyword, then filter its results in Alfred. Lists show the server's default first page, sorted by the latest review update. Alfred caches successful nonempty results for 60 seconds.

- Return opens the selected work in Kikoeru.
- Option–Return opens its DLsite page.
- Quick Look previews the Kikoeru work URL.
- `kkcd` finds the first matching Kikoeru work among the frontmost browser's tabs and opens its DLsite page.

Keywords are configurable. Token and cover files live in Alfred's workflow cache, isolated by API endpoint and username. Missing covers do not prevent lists from loading. Use Alfred's debugger to inspect request diagnostics.
