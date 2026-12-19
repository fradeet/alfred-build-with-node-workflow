# Alfred interface language

Use English for all Alfred-facing text unless the user explicitly requests another language. This includes workflow descriptions, configuration labels and help, Script Filter titles and subtitles, detail labels, empty states, and error messages.

Preserve server-provided content such as usernames and failure reasons in its original language. Repository documentation and conversation may follow the user's language.

# User configuration

Expose every user-facing setting in Alfred Workflow Configuration through `info.plist`'s `userconfigurationconfig`, following `jtokener-manager` as an example. Define an appropriate control, English label/help, default, required flag, and workflow-prefixed variable name. Adding or updating these configuration entries is authorized as part of implementing a user setting; preserve existing nodes, connections, and unrelated settings.

For Alfred UI, import the same variables through `variablesconfig` with `src: "variable"` and `scriptenv: true` when scripts need them. Wire the configuration through to runtime behavior and document it; do not require users to manually add environment variables, edit `.env` files, or change source code for normal Alfred use. Explicit environment files may remain available for standalone CLI development. Never store actual credentials in configuration defaults or generated artifacts.

# Network requests

Every HTTP request made by a workflow must explicitly set `User-Agent` to `<package-name>/<package-version> (Alfred Workflow; fradeet)`. Read the name and version from that workflow's `package.json` and bundle the metadata into the runtime artifact. Set the header in the shared HTTP client so API requests, retries, and resource downloads all carry it; apply the same convention to curl requests.
