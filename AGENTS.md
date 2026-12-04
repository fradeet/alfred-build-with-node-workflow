# Alfred interface language

Use English for all Alfred-facing text unless the user explicitly requests another language. This includes workflow descriptions, configuration labels and help, Script Filter titles and subtitles, detail labels, empty states, and error messages.

Preserve server-provided content such as usernames and failure reasons in its original language. Repository documentation and conversation may follow the user's language.

# Network requests

Every HTTP request made by a workflow must explicitly set `User-Agent` to `<package-name>/<package-version> (Alfred Workflow; fradeet)`. Read the name and version from that workflow's `package.json` and bundle the metadata into the runtime artifact. Set the header in the shared HTTP client so API requests, retries, and resource downloads all carry it; apply the same convention to curl requests.
