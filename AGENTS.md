<!-- GRIMOIRE:START -->
## Grimoire

This project maintains shared knowledge at `.grimoire/`:

- `CONTEXT.md` — project glossary and non-obvious domain constraints (may split into `CONTEXT-[domain].md`)
- `adr/` — active architecture decision records (scan `adr/INDEX.md` first)
- `spec/` — living capability/domain specifications

Consult `adr/INDEX.md` and relevant grimoire files before making design decisions that affect project concepts, architecture, or requirements.

Workflow orchestrators (invoke directly or route via `grimoire-help`; do not auto-escalate on routine edits):

| Need                                                        | Workflow                        |
| ----------------------------------------------------------- | ------------------------------- |
| Unsure which workflow to pick (natural-language routing)    | `grimoire-help`                 |
| Onboarding to an unfamiliar repo or legacy subsystem        | `grimoire-onboard`              |
| Fuzzy requirements, spec, or tickets                        | `grimoire-refine`               |
| High-risk change impact, blast radius, or go/no-go review   | `grimoire-assess`               |
| Coordinated implementation, QA gates, or checkpoints        | `grimoire-loop`                 |
| Urgent bug fix, regression, or incident patch               | `grimoire-hotfix`               |
| Pre-commit/PR self-check, diff cleanup, and handoff summary | `grimoire-ship`                 |
| Subsystem or repo-wide structural refactor                  | `grimoire-refactor`             |
| Periodic cleanup of stale tracked `.grimoire/` docs         | `grimoire-tidy`                 |
| Routine bounded task or direct Q&A                          | Plain request (no orchestrator) |
<!-- GRIMOIRE:END -->

<!-- CODEGRAPH_START -->
## CodeGraph

In repositories indexed by CodeGraph (a `.codegraph/` directory exists at the repo root), reach for it BEFORE grep/find or reading files when you need to understand or locate code:

- **MCP tool** (when available): `codegraph_explore` answers most code questions in one call — the relevant symbols' verbatim source plus the call paths between them, including dynamic-dispatch hops grep can't follow. Name a file or symbol in the query to read its current line-numbered source. If it's listed but deferred, load it by name via tool search.
- **Shell** (always works): `codegraph explore "<symbol names or question>"` prints the same output.

If there is no `.codegraph/` directory, skip CodeGraph entirely — indexing is the user's decision.
<!-- CODEGRAPH_END -->

## Documentation language

Write documentation in English, including examples and quoted discussions. Chinese is allowed only in explicitly designated Chinese-language documents, such as `README.zh-CN.md`.
