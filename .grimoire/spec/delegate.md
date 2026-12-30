# RPC subagent delegation (`pi-delegate`)

**Updated:** 2026-10-26
**Sources:** Consolidated living contract from `0001-rpc-subagent-delegation.md` through `0010-lightweight-result-handoff-template.md`, `0012-opt-in-task-execution-budgets.md`, and `0016-explicit-status-only-delegation-waiting.md`, incorporating settled policy updates from ADR 0021 (query-only background retrieval), ADR 0028 (opt-in soft pressure), and ADR 0031 (skill-owned worktree MCP preparation).
**ADRs:** [ADR 0002](../adr/0002-session-owned-background-delegation.md), [ADR 0003](../adr/0003-per-delegation-soft-pressure.md), [ADR 0004](../adr/0004-task-addressed-runtime-steering.md), [ADR 0005](../adr/0005-per-task-model-selection.md), [ADR 0006](../adr/0006-runtime-concurrency-and-delegated-usage.md), [ADR 0007](../adr/0007-external-worktree-lifecycle-and-parent-integration.md), [ADR 0008](../adr/0008-generic-per-delegation-working-directory.md), [ADR 0009](../adr/0009-bundled-worktree-skill-without-plugin-git-management.md), [ADR 0010](../adr/0010-independent-workspace-packages.md), [ADR 0012](../adr/0012-default-startup-failure-diagnostics.md), [ADR 0016](../adr/0016-unified-scope-local-task-discovery.md), [ADR 0017](../adr/0017-advisory-result-handoff-template.md), [ADR 0021](../adr/0021-query-only-background-result-retrieval.md), [ADR 0022](../adr/0022-opt-in-task-execution-budgets.md), [ADR 0028](../adr/0028-opt-in-delegation-soft-pressure.md), [ADR 0029](../adr/0029-explicit-waiting-with-status-only-responses.md), [ADR 0031](../adr/0031-skill-owned-worktree-mcp-configuration-preparation.md)

## Requirements

### R1. Fresh Pi RPC subagents, parent-only boundary, and tool inheritance

1. **Parent-only tools:** Register `delegate`, `delegate_list`, `delegate_wait`, `delegate_status`, `delegate_steer`, and `delegate_cancel` only in the parent agent. Launched children must never register, discover, or reach any delegation tool (directly, via `tool_search`, or via `codemode`).
2. **Fresh sessions & explicit context:** Each delegation launches a fresh Pi RPC subprocess/session receiving explicit `task` and optional `context` without automatically copying the parent's full conversation.
3. **Tool reinitialization:** Reinitialize the parent's tool sources and conventional configuration in the child (excluding delegation tools), preserving parent active-tool state and discoverable capabilities (`tool_search`, `codemode`) without proxying tool execution to the parent. Explicitly fail unreconstructible runtime-only tools instead of silently omitting them.
4. **Terminal outcomes & startup diagnostics:** Distinguish `completed`, `incomplete`, `failed`, and `cancelled`, keeping generation-length incompleteness distinct from presentation truncation. Return a bounded tail of child stderr by default on startup failure (never on success, no persisted stderr file). Clean up owned child processes and temporary initialization resources on every exit while preserving full-output artifact files when produced.

### R2. Synchronous default and session-owned background execution (query-only)

1. **Execution modes:** Synchronous delegation is the default (waits for child completion, returns final text directly, propagates parent-call cancellation). Opt-in `background: true` (supported in long-lived TUI/RPC sessions, not promised in one-shot print/JSON mode) returns a scope-local `taskId` immediately.
2. **Query-only background retrieval:** Background completion does not send automatic model-visible completion messages, queue follow-ups, or wake an idle parent ([ADR 0021](../adr/0021-query-only-background-result-retrieval.md)). Results, status, diagnostics, and usage remain queryable on demand via `delegate_list`, `delegate_wait`, and `delegate_status` until scope invalidation.
3. **Ownership & teardown:** Accepted background tasks belong to the current Pi session/branch runtime, not the initiating parent turn (ordinary turn cancellation does not cancel background tasks). Exit, reload, session replacement, and `/tree` branch navigation cancel owned background tasks, clean up resources, and invalidate old handles so old-scope results never leak into a new scope.
4. **Nonblocking background UI:** Refuse/cancel blocking modal UI requests (selection, confirmation, input, editor) from background children individually without automatically classifying the whole task as cancelled.

### R3. Shared FIFO concurrency scheduling and delegated usage accounting

1. **Concurrency pool:** Enforce a startup-configurable positive-integer max concurrency (default **4**) shared across synchronous and background delegations in the current parent runtime (excluding the parent agent). Slots are occupied from admission through child initialization, execution, and completion of owned cleanup.
2. **FIFO queueing:** When full, retain accepted invocations in `queued` state without spawning a child; admit in FIFO order skipping cancelled/invalidated entries. Capture task/model/pressure/budget inputs at submission so later parent changes do not alter queued tasks. Distinguish `queued`, `initializing`, and `running` accurately.
3. **Authoritative usage & runtime total:** Maintain latest per-task usage across assistant, tool-result, standalone usage, and compaction/branch-summary child entries without double-counting streaming snapshots, final readback, or repeated queries. Retain partial observed usage on failure/cancellation. Aggregate consumed delegated usage into a runtime-local cumulative **delegated total** (persisting across 5s row expiry and branch navigation; resetting on session replacement/reload), kept clearly separate from Pi's parent-session totals.

### R4. Per-task startup model/thinking selection and working directory

1. **Exact model & native thinking:** Accept independent optional `model: { provider, id }` and `thinkingLevel` inputs, inheriting omitted fields from the parent at submission. Resolve models strictly by exact `provider/id` without CLI fuzzy matching or silent fallback; confirm model and Pi-adjusted effective thinking level via child RPC state before submitting the original task. Expose requested vs confirmed configuration separately in results and UI; never mutate parent selection or saved defaults or copy resolved secrets.
2. **Generic `cwd` & bundled worktree skill:** Accept an optional generic `cwd` parameter (defaulting to parent `cwd`, validated before launch, never mutating parent `cwd`, not an OS sandbox). Keep Git worktree creation, removal, merge, and local `.pi/mcp.json` preparation outside the plugin runtime in the bundled `delegate-worktree` skill ([ADR 0007](../adr/0007-external-worktree-lifecycle-and-parent-integration.md), [ADR 0009](../adr/0009-bundled-worktree-skill-without-plugin-git-management.md), [ADR 0031](../adr/0031-skill-owned-worktree-mcp-configuration-preparation.md)).

### R5. Opt-in soft pressure, opt-in execution budgets, and advisory handoff

1. **Opt-in soft pressure:** Disabled by default when `pressure` is omitted ([ADR 0028](../adr/0028-opt-in-delegation-soft-pressure.md)). When explicitly enabled (e.g., `pressure: {}`), apply per-invocation two-stage advisory reminders (default warning: 5m or 20 completed turns; urgent: 10m or 40 completed turns; `urgent > warning`; inclusive `>=` OR triggers; once per stage) delivered via Pi RPC `steer`. Clock starts at original-task onset (excluding queue/init, including provider/tool waits); turns count completed assistant-plus-tools cycles (`turn_end`). Never auto-cancel or alter terminal status solely due to pressure.
2. **Opt-in execution budgets:** Accept optional `budget: { maxSeconds?, maxTurns? }` (no default limits; invalid values fail pre-launch). Measure original-task running time and completed turns identically to pressure; disclose effective limits and stop behavior upfront in the child prompt. When either threshold is reached, trigger runner-owned cancellation immediately (no extra wrap-up turn), record explicit budget-stop cause/dimension/observed values, retain partial assistant text and usage, and keep pressure independent. Cancellation does not roll back file or external side effects.
3. **Opt-in advisory handoff:** Accept optional `resultFormat: "handoff"` (omitted retains free-text). Include concise reporting guidance (completed/unfinished work, changed paths, deliverables, checks performed/omitted, blockers/decisions) subordinate to explicit task output requirements, without parsing/validating reports, retrying, or equating completion with acceptance.

### R6. Task discovery, explicit status-only waiting, background steering, and TUI

1. **Unified task records & discovery:** Retain accepted synchronous and background task records and available results until scope invalidation (independent of 5s visual row expiry). `delegate_list` returns bounded summaries; `delegate_status` returns full details/results by exact `taskId`. Repeated queries never charge usage again.
2. **Explicit status-only waiting:** `delegate_wait` accepts one or more exact current-scope `taskId`s, `condition: "any" | "all"` (default `"any"`), and `timeoutSeconds` (default 30, max 120). Evaluates already-terminal records immediately; counts all terminal outcomes (`completed`, `incomplete`, `failed`, `cancelled`) as ended; returns return reason and selected task statuses **without** child result bodies or diagnostics. Timeout or wait abort never cancels tasks; scope invalidation ends obsolete waits cleanly.
3. **Background-only runtime steering & cancellation:** `delegate_cancel` and `delegate_steer` apply strictly to active background tasks (rejecting synchronous `taskId`s explicitly). `delegate_steer` requires runner-owned readiness (original task started, before `agent_settled`), prefixes plain text to prevent slash-command dispatch, serializes with automatic pressure through one task-local boundary, and returns honest RPC receipts (`queued`/`handled`/`not_ready`/`closed`/`failed`/`uncertain` without auto-retry). Manual steering failure never fails a healthy task.
4. **Compact Agents widget & floating `/delegates` panel:**
   - Render a compact above-input Agents widget (without depending on `pi-open-tui`) showing capacity (`active: X/Y · queued: Z`), cumulative delegated total (`↑input ↓output RcacheRead WcacheWrite · $cost`), and per-task rows with monotonic session-local `#N` identity, title, elapsed time, English turn labels (`1 turn` / `N turns`), acknowledged pressure stage, confirmed `model`/`thinking`, per-task usage, and current activity/outcome (retained 5s after termination), styled via active Pi theme roles and lightweight vertical rail connectors.
   - Provide `/delegates` floating overlay for list/detail inspection and background-only cancel/steer actions, updating live by exact `taskId` and restoring editor focus on close without cancelling work.
   - Support a public consumer API (`packages/pi-delegate/src/api.ts`) allowing packages like `pi-goal` and `pi-btw` to execute tasks, observe in-flight `taskId`/phase, and selectively suppress only their own invocation's compact Agents row while keeping records, queries, `/delegates`, and accounting intact.

## Solution

`packages/pi-delegate/` separates concerns across invocation validation/capture (`arguments.ts`, `configuration.ts`, `cwd.ts`, `pressure.ts`, `budget.ts`, `result-format.ts`), FIFO capacity admission (`scheduling.ts`), child RPC lifecycle and tool inheritance (`runner.ts`, `rpc.ts`, `child.ts`, `inheritance.ts`, `steering.ts`, `startup-diagnostics.ts`), session-owned background execution and unified task records (`background.ts`, `tasks.ts`, `task-query.ts`, `task-wait.ts`, `usage.ts`), visual presentation (`status.ts`, `task-panel.ts`), and the public consumer API (`api.ts`, `api-service.ts`).

### Seams

| Seam                 | Connects                                            | Expects                                                                  | Provides                                                                                                    |
| -------------------- | --------------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Parent tool surface  | Parent model → `delegate.ts`                        | Validated parameters, parent-only registration                           | `delegate`, `delegate_list`, `delegate_wait`, `delegate_status`, `delegate_steer`, `delegate_cancel`        |
| Admission & runner   | `scheduling.ts` → `runner.ts` → Pi RPC child        | Captured config/cwd/pressure/budget, FIFO slot, cancellation signal      | Fresh child, reconstructed tools, verified model/thinking, serialized steering, cleanup before slot release |
| Task records & usage | Runner observations → `tasks.ts` & `usage.ts`       | Exact `taskId`, scope generation, authoritative/streaming usage          | Scope-lifetime query/wait/panel source and separate cumulative delegated total                              |
| Presentation & panel | `tasks.ts` / runner → `status.ts` & `task-panel.ts` | Active host theme, terminal width, selective row-suppression opt-in      | Compact Agents widget (5s terminal retention) and `/delegates` overlay                                      |
| Public consumer API  | `pi-goal` / `pi-btw` → `api.ts`                     | Task/context, `cwd`, invocation options, presentation-replacement opt-in | Shared admission/execution/records/accounting and in-flight task observations                               |

## End-to-End Tests

### Core RPC execution, parent-only boundary, and tool inheritance

- **Given:** Parent with active direct tools, inactive discoverable tools (`tool_search`/`codemode`), and separately an unreconstructible runtime-only tool.
- **When:** Delegate runs synchronously and child inspects/invokes tools; also test startup failure stderr capture.
- **Then:** Delegation tools are unreachable in children; active/discoverable tools are reconstructed without proxying; unreconstructible tools fail explicitly; startup failures include bounded stderr tail; child processes are cleaned up on all exits.

### Background execution, query-only retrieval, waiting, and steering

- **Given:** Long-lived TUI/RPC parent session with concurrent background and synchronous tasks.
- **When:** Launch background work, wait with `delegate_wait` (`any`/`all`, default/custom timeout, abort), steer with `delegate_steer` (during init vs active vs settled, slash-prefixed text), retrieve via `delegate_status`, and navigate branches or reload.
- **Then:** No automatic completion messages or idle wake-ups occur; `delegate_wait` returns statuses only without cancelling on timeout/abort; `delegate_steer` returns truthful receipts and rejects synchronous/not-ready/terminal tasks; branch/session invalidation cleans up and blocks stale results.

### Concurrency, model/thinking verification, `cwd`, pressure, budgets, and handoff

- **Given:** Pool limit 4 with >4 submissions, exact model/thinking overrides (including adjusted thinking and child-only auth failure), custom `cwd` + worktree MCP prep, opt-in `pressure: {}`, opt-in `budget`, and `resultFormat: "handoff"`.
- **When:** Tasks queue, initialize, run, hit pressure/budget thresholds, or cancel while queued.
- **Then:** FIFO admission holds slots through cleanup; model/thinking confirm before task start without fallback or parent mutation; omitted pressure sends no reminders while enabled pressure reminds once per stage; budget cancels immediately with explicit stop cause and retained partial text/usage; handoff stays advisory without validation.

### Usage accounting, Agents widget, and `/delegates` panel

- **Given:** Active and completed/failed/cancelled tasks across both modes, theme switches, narrow widths, and consumer-suppressed invocations.
- **When:** Tasks stream, expire after 5s, navigate branches, and are inspected/controlled in `/delegates`.
- **Then:** Cumulative delegated total survives 5s row expiry and branch navigation without double-counting and stays separate from Pi parent totals; Agents rows render rail/theme/alignment safely; `/delegates` preserves selection by `taskId` and keeps controls background-only.

## Decisions

- **Choice:** Fresh Pi RPC subprocesses with conventional tool reinitialization and parent-only registration ([ADR 0002](../adr/0002-session-owned-background-delegation.md)).
- **Reason/source:** Avoids cross-process tool-proxy complexity and prevents recursive delegation in code.
- **Choice:** Query-only background retrieval ([ADR 0021](../adr/0021-query-only-background-result-retrieval.md)), status-only `delegate_wait` ([ADR 0029](../adr/0029-explicit-waiting-with-status-only-responses.md)), and opt-in soft pressure ([ADR 0028](../adr/0028-opt-in-delegation-soft-pressure.md)).
- **Reason/source:** Prevents duplicate context injection, unnecessary polling payloads, and unsolicited wrap-up pressure on long-running tasks.
- **Choice:** Generic `cwd` plus bundled `delegate-worktree` skill instead of plugin-owned Git management ([ADR 0007](../adr/0007-external-worktree-lifecycle-and-parent-integration.md), [ADR 0008](../adr/0008-generic-per-delegation-working-directory.md), [ADR 0009](../adr/0009-bundled-worktree-skill-without-plugin-git-management.md), [ADR 0031](../adr/0031-skill-owned-worktree-mcp-configuration-preparation.md)).
- **Reason/source:** Keeps Git lifecycle, MCP config prep, and merge integration with the parent agent.

## Out of Scope

- Cross-session persistent background services, OS-level filesystem sandboxing, plugin-owned Git worktree/merge automation, automatic token/cost budget enforcement, structured report schema enforcement, automatic model routing, or runtime dependency on `pi-open-tui`.
