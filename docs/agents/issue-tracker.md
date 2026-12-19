# Issue tracker: GitHub

Issues and specs live in GitHub Issues for
`fradeet/alfred-build-with-node-workflow`. Use the `gh` CLI
from this repository.

## Conventions

- Before the first issue creation in a session, verify the target
  with `gh repo view --json nameWithOwner`.
- File issues only in this repository, never in the skills source
  repository or an upstream repository.
- Create: `gh issue create --title "..." --body-file <path>`.
  For multiline bodies, write the exact text to a temporary file.
- Read: `gh issue view <number> --json number,title,body,labels,comments`.
- List: `gh issue list --state open --json number,title,body,labels,comments`.
  Add label and state filters as needed.
- Comment: `gh issue comment <number> --body-file <path>`.
- Apply or remove labels: `gh issue edit <number> --add-label "..."`
  or `--remove-label "..."`.
- Close: post the explanation as a comment, then run
  `gh issue close <number>`. Post comments separately even when
  the issue is already closed.

## Parent issues and blockers

Use GitHub native sub-issues and issue dependencies when available.
Check the installed CLI's help for supported flags.

API alternatives:

- Link a child to a parent:
  `gh api --method POST repos/fradeet/alfred-build-with-node-workflow/issues/<parent>/sub_issues -F sub_issue_id=<child-db-id>`.
- Mark a child as blocked:
  `gh api --method POST repos/fradeet/alfred-build-with-node-workflow/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`.
- Obtain a database ID:
  `gh api repos/fradeet/alfred-build-with-node-workflow/issues/<number> --jq .id`.
  Database IDs differ from issue numbers and node IDs.
- Count open blockers:
  `gh api repos/fradeet/alfred-build-with-node-workflow/issues/<number> --jq .issue_dependencies_summary.blocked_by`.

When native relationships are unavailable, put `Part of #<parent>`
and `Blocked by: #<number>, #<number>` at the top of the child body,
and track children in the parent's task list.
An issue is unblocked when all its blockers are closed.

## Pull requests as a triage surface

**PRs as a request surface: no.**

Set this to `yes` if external PRs should enter the triage queue.
When enabled, read the PR body, comments and diff; use the
corresponding `gh pr` commands to comment, label and close.
GitHub issues and PRs share a number space; resolve the type
before acting on a bare number.

## Skill terminology

“Publish to the issue tracker” means create a GitHub issue.
“Fetch the relevant ticket” means read its issue and comments.

## Wayfinding operations

- Map: one issue labelled `wayfinder:map`, containing Notes,
  Decisions-so-far and Fog.
- Children: sub-issues labelled `wayfinder:<type>`, where type is
  `research`, `prototype`, `grilling` or `task`.
- Frontier: the first open child in map order with no assignee
  and no open blockers. If sub-issues are unavailable, use the
  map's task list and the fallback relationship lines.
- Claim: `gh issue edit <number> --add-assignee @me`.
- Resolve: comment with the answer, close the child, then append
  a brief finding and link to the map's Decisions-so-far.
