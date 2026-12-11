# Domain Docs

## Layout

This repository uses a single-context layout:

- `GLOSSARY.md` at the repository root.
- `docs/adr/` for architecture decision records.

These documents are created lazily when domain terms or decisions
are resolved. Setup does not create placeholder domain documents.

## Before exploring

Read the root `GLOSSARY.md` and ADRs relevant to the area of work.

If a root `GLOSSARY-MAP.md` exists in the future, follow its links
to the glossaries relevant to the topic and read any relevant
context-specific ADRs.

If these files or directories do not exist, proceed silently.
Do not flag their absence or suggest creating them upfront.
The `domain-modeling` skill, reached through `grill-with-docs`
or `improve-codebase-architecture`, creates them as needed.

## Use the glossary's vocabulary

Use the glossary's terms in issue titles, refactor proposals,
hypotheses and test names. Avoid synonyms it explicitly excludes.

If a needed concept is absent, reconsider whether it belongs
in the project's vocabulary or note the gap for `domain-modeling`.

## Flag ADR conflicts

Explicitly identify any existing ADR that a proposal contradicts,
and explain why reopening that decision may be justified.
