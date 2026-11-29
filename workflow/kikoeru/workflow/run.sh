#!/bin/bash
set -eu

fail() {
    printf '%s\n' 'Kikoeru requires Node.js 26+. Set Node.js Path in workflow configuration.' >&2
    if [[ "${1:-}" == 'favourite' ]]; then
        printf '%s\n' '{"items":[{"title":"Node.js 26+ is required","subtitle":"Set Node.js Path in workflow configuration","valid":false}]}'
    fi
    exit 1
}

node_path=''
if [[ -n "${KIKOERU_NODE_PATH:-}" ]]; then
    candidates=("$KIKOERU_NODE_PATH")
else
    candidates=("$(command -v node || true)" /opt/homebrew/opt/node@26/bin/node /opt/homebrew/bin/node /usr/local/opt/node@26/bin/node /usr/local/bin/node)
fi
for candidate in "${candidates[@]}"; do
    if [[ -x "$candidate" ]] && "$candidate" -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 26 ? 0 : 1)' >/dev/null 2>&1; then
        node_path="$candidate"
        break
    fi
done
[[ -n "$node_path" ]] || fail "${1:-}"

workflow_dir="$(cd "$(dirname "$0")" && pwd)"
if [[ "${alfred_debug:-0}" == '1' ]]; then
    set -- "$@" --debug
fi
exec "$node_path" "$workflow_dir/cli.mjs" "$@"
