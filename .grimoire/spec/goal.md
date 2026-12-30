# Bounded goals built on `pi-delegate`

**Updated:** 2026-11-15
**Sources:** Consolidated living contract from `0019-bounded-goals-on-delegate.md` (including conversational creation R7) and `0020-goal-progress-and-readable-list.md` (including compact visual progress and selective delegate presentation).
**ADRs:** [ADR 0002](../adr/0002-session-owned-background-delegation.md), [ADR 0006](../adr/0006-runtime-concurrency-and-delegated-usage.md), [ADR 0010](../adr/0010-independent-workspace-packages.md), [ADR 0021](../adr/0021-query-only-background-result-retrieval.md), [ADR 0022](../adr/0022-opt-in-task-execution-budgets.md), [ADR 0029](../adr/0029-explicit-waiting-with-status-only-responses.md)

## Requirements

### R1. Separate goal coordination from delegated execution

1. Deliver `packages/pi-goal/` as an independent workspace package depending on `packages/pi-delegate/` solely through its supported public package interface. Do not copy its runner, deep-import internals, or create a competing task manager.
2. The parent agent coordinates the objective: derive bounded work items, supply explicit task context, inspect outcomes, update progress, and choose further work, completion review, or a user blocker. Workers and independent reviewers run through `pi-delegate`.
3. Provide user-accessible commands to create/start a goal (`/goal <natural-language objective>`), inspect current/saved goals (`/goal`, `/goal list`, `/goal status [id]`), pause (`/goal pause`), and explicitly resume a saved goal.
4. Persist objective, acceptance conditions, logical work items and progress, available outcome/evidence summaries, checkpoints, stop reasons, review results, and allowance state. Keep logical work items distinct from transient delegate task handles and distinct execution attempts.
5. A child reporting `completed` does not satisfy a work item's acceptance conditions or complete the goal. Preserve distinct meanings of `failed`, `incomplete`, and `cancelled` rather than translating them into success.

### R2. One supported delegate integration boundary

1. Consume `pi-delegate`'s public entry point to submit work, observe in-flight task identity/phase and available results, request invocation-scoped compact-row suppression, and cancel goal-owned work.
2. Goal submissions and ordinary delegate tool calls in the same runtime share the same task records, admission control, execution owners, and delegated accounting without duplicating tool registrations, schedulers, or usage charges.
3. Preserve ordinary synchronous/background calls and query-only background completion (no unsolicited completion messages or idle-parent wake-up). Goal's authorized continuation is owned by `pi-goal`.
4. Preserve fresh-child execution, explicit context transfer, tool reconstruction, and parent-only delegation/goal boundaries: a child loading inherited goal code must not acquire the parent's goal, start continuation, or recursively orchestrate workers.
5. Report missing or incompatible public integration visibly; never fall back to private imports or a second executor. Support both source and built package entries and both extension load orders.

### R3. Global, session-inspired persistence

1. Store all goal-owned durable/runtime state outside the working directory under the resolved global Pi agent root (`$PI_CODING_AGENT_DIR` or `~/.pi/agent`) in its own `goals/` namespace. Never derive storage from `cwd`, project-local `.pi/`, or session-directory overrides, and never fall back to project-local storage on failure.
2. Use a goal-specific versioned JSONL journal format (header with goal ID, creation time, and working-directory association; typed, identified, timestamped entries with optional parent-entry links). Do not mix journals into `sessions/` or modify native session files.
3. Associate each goal with a stable goal ID and its working directory so global storage never silently runs a goal against an arbitrary open directory. Header identity must not rely on filename decoding alone.
4. Persist essential progress and available result/evidence summaries rather than only live task IDs or temporary output paths; disclose unavailable referenced files rather than treating them as verified evidence.
5. Never silently overwrite another goal, discard committed progress, or treat unreadable/corrupt state as permission to launch work. Prevent duplicate active execution of the same saved goal and surface actionable errors or recovery-needed state.

### R4. Explicit, bounded continuation

1. Starting or resuming autonomous work requires an explicit positive finite dispatch allowance (no implicit unlimited mode or silent numeric default). Display effective and remaining allowance clearly as dispatch capacity, not tokens, chat turns, cost, or elapsed time.
2. Share the allowance across all goal-initiated worker and reviewer dispatches; charge before admitting work, and do not allow coordinator continuations to bypass the bound.
3. Child completion, review rejection, or failed/incomplete attempts never reset allowance. Persist consumed capacity across reload/recovery.
4. When remaining capacity cannot dispatch the next needed work or review, pause with an allowance-exhausted reason and save progress without making an unbudgeted wrap-up or retry call.
5. Keep goal dispatch allowance distinct from delegate's per-task time/turn execution budgets, advisory pressure, and reported usage.
6. Continue only while the current runtime owns the active, authorized goal. Completion, pause, blockers, and scope teardown halt further dispatches; late results cannot restart stopped goals or replacement runtimes.

### R5. Pause, teardown, and deliberate recovery

1. User pause immediately revokes scheduling permission and requests cancellation of goal-owned queued/running workers and reviewers, waiting for delegate's cleanup before treating them as settled.
2. Pause affects only the selected goal's work — never unrelated ordinary delegations or another goal. Preserve applied file edits, external effects, partial output/usage, and honest attempt status (cancellation is not rollback).
3. Exit, reload, session replacement, and branch navigation retain delegate's invalidation/cancellation rules. Global journals survive, but live execution and task handles do not become persistent services.
4. Saved unfinished goals are inspectable after restart/invalidation but never resume automatically. Explicit resume supplies a new allowance and requires inspecting actual workspace files/tests, artifacts, blockers, and previous attempt state (`goal_reinspect`) before dispatching fresh work.
5. Never claim to reconnect dead child processes, reuse invalid task handles, or blindly replay interrupted attempts. A missing working directory or unverifiable required state is a visible blocker.

### R6. Independent completion review

1. Before marking a goal complete, obtain an independent assessment through a fresh delegated reviewer separate from the worker, passing objective, acceptance conditions, attempt summaries, and artifact/evidence references explicitly.
2. Review assesses objective and evidence rather than worker terminal status; persist an interpretable pass/reject outcome and reasons in the global journal.
3. Only a current affirmative review permits goal completion. Rejected, failed, cancelled, missing, or stale reviews (after work or acceptance conditions change) leave the goal unfinished.
4. On rejection, the coordinator may dispatch further bounded work if allowance remains, or pause/block. No implicit bypass or unlimited repair loop exists.
5. Reviewer dispatch and cancellation obey the same allowance and ownership controls. Review is not an OS sandbox.

### R7. Conversational creation with runtime-owned start confirmation

1. Accept `/goal <natural-language objective>` without requiring handwritten JSON.
2. Use the current parent agent in ordinary chat to organize objective, acceptance conditions, and necessary missing details (including explicit finite allowance). Draft discussion is ordinary chat, never goal-authorized autonomous execution.
3. Before activation, present a runtime-owned confirmation interaction displaying objective, acceptance conditions, explicit allowance, and working directory with Start/Cancel actions. Model-generated fields (e.g., `confirmed: true`), tool calls, or chat assent never substitute for runtime-owned confirmation.
4. Bind confirmation to the displayed draft and working directory; any modification invalidates prior confirmation. Cancel/dismissal launches no work.
5. After valid confirmation, activate through the existing goal controller, global persistence, and delegate integration. Enforce parent-only draft submission in code.

### R8. Readable human inspection and live compact progress with selective delegate replacement

1. **Truthful semantics:** Never equate worker completion with item acceptance or all-items-accepted with goal completion. Distinguish saved durable state from confirmed live execution; label missing review/run/live observations honestly.
2. **Readable commands:**
   - `/goal list` shows objective summaries, copyable exact goal IDs, saved status, accepted/total counts, and saved `cwd` without dumping evidence or journal bodies.
   - `/goal` and `/goal status` show current goal/draft state or a clear empty result, including the complete objective and exact observed current `taskId` (or explicit unavailable state) when locally owned.
   - `/goal status <id>` displays objective/conditions, item progress, allowance, stop/recovery info, and review outcome without implying saved data is live.
   - Visibly distinguish empty stores, per-record corrupt files (while still listing valid records), overall store-access errors, and invalid/missing lookup IDs.
   - Inspection commands are strictly read-only and never launch work, acquire ownership, repair journals, or mutate allowance. Existing structured model-facing tool outputs remain intact.
3. **Live compact above-editor view:**
   - Normal layout uses three compact rows: concise source-derived title + accepted/total count, combined activity/item, and dispatch allowance (no permanent UUID row and no routine not-yet-reviewed row; narrow widths may wrap header safely, and important blockers/review/recovery exceptions remain visible).
   - Correlate logical item and real subagent `taskId` as soon as observed in-flight through the public delegate boundary; distinguish worker vs reviewer and queue/init/run/cleanup/pause/recovery phases truthfully.
   - Use restrained, demand-only spinner animation (e.g., 120ms unreferenced timer) only during observed running worker/reviewer activity; static states (draft, queued, initializing, assessment, cleanup, paused, terminal) do not animate. State transitions invalidate immediately; disposal stops timers and guards late callbacks.
   - Use active host theme tokens without depending on `pi-open-tui`; handle Unicode/display-width safety and untrusted text escaping on all surfaces.
4. **Selective delegate row replacement:**
   - Suppress only the compact Agents row for goal-owned worker/reviewer invocations from initial display through ordinary terminal retention (no flash).
   - Ordinary synchronous/background delegate tasks and other API consumers keep default rows even with matching titles.
   - Hidden goal tasks remain fully discoverable/queryable via `delegate_list`, `delegate_status`, and `/delegates`, with unchanged admission, cancellation, cleanup, and shared usage accounting. Never globally mute delegate's widget.
   - Non-TUI execution, records, and structured queries work without mounting the widget.

## Solution

`packages/pi-goal/` coordinates goal lifecycles via `model.ts`, `store.ts`, `controller.ts`, `creation.ts`, `presentation.ts`, and `progress-view.ts`, consuming `packages/pi-delegate/`'s public consumer API for execution, in-flight task observations, and invocation-scoped compact-row suppression.

### Seams

| Seam                         | Connects                                              | Expects                                                                                                | Provides                                                                                                                                |
| ---------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Public delegate boundary     | `pi-goal` → `pi-delegate` public API                  | Explicit task/context, `cwd`, invocation options, presentation-replacement opt-in, cancellation signal | Shared task records, admission, accounting, in-flight `taskId`/phase observations, selective compact-row suppression, terminal outcomes |
| Global persistence           | `pi-goal` store ↔ `$PI_CODING_AGENT_DIR/goals/`       | Goal ID, `cwd`, typed timestamped JSONL entries                                                        | Reconstructible durable state, per-record error isolation, no project-local bookkeeping                                                 |
| Confirmation gate            | Draft tool / parent chat → runtime UI → controller    | Proposed objective, criteria, explicit positive integer allowance, `cwd`                               | Runtime-owned Start/Cancel bound to exact draft; prevents model self-authorization                                                      |
| Human inspection & live view | Commands & TUI widget ↔ controller/store/observations | Current runtime state, global store, host theme/width                                                  | Read-only human summaries/details, compact 3-row live progress, demand-only animation, clean disposal                                   |

## End-to-End Tests

### E1 — Worker progress without duplicate Agents rows

- **Given:** A confirmed goal, planned item, and unrelated ordinary delegate task with controlled queue/init/run holds.
- **When:** Goal dispatches its worker while the user views the TUI before return.
- **Then:** The compact 3-row goal view shows live phase/item; `/goal status` exposes the exact observed `taskId`; the goal task never flashes in delegate's compact Agents rows while the unrelated task does; both remain discoverable in delegate tools and `/delegates`; worker completion alone does not increment accepted counts.

### E2 — Acceptance, independent review, rejection, and completion

- **Given:** A worker result pending assessment with sufficient allowance.
- **When:** Parent records acceptance evidence, runs fresh independent review, and exercises rejected/error/stale review vs current approval.
- **Then:** Only explicit acceptance increments counts; review displays distinctly without a delegate compact row; rejected/error/stale reviews leave the goal unfinished; only current valid approval completes the goal.

### E3 — Conversational creation and runtime-owned confirmation

- **Given:** User runs `/goal <natural-language objective>`.
- **When:** Parent discusses and proposes a draft; user edits draft or cancels, then confirms a final draft with explicit finite allowance.
- **Then:** Draft discussion dispatches no work; modifying any draft field invalidates prior confirmation; Cancel starts nothing; Start activates the goal controller and global journal.

### E4 — Readable global list, exact saved lookup, and damaged records

- **Given:** Absent store, mixed valid/corrupt records across multiple `cwd`s with Unicode text, and invalid lookup IDs.
- **When:** User runs `/goal list` and `/goal status <id>`.
- **Then:** Empty, partial-success-with-errors, and overall failures are distinguished; valid records remain visible beside per-record errors; saved active state is never presented as confirmed live execution; no mutation or automatic resume occurs.

### E5 — Allowance exhaustion, pause, cleanup, and deliberate recovery

- **Given:** Active goal work/review and an unrelated delegation under allowance exhaustion, user pause during cleanup hold, or scope invalidation/restart.
- **When:** Allowance runs out, user pauses, or session restarts/navigates branches.
- **Then:** Goal stops scheduling without extra wrap-up calls; pause cancels only goal-owned children and waits for cleanup; unrelated work and consumed usage remain intact; restart requires explicit resume + reinspection without reconnecting dead processes or replaying blindly.

### E6 — Public API, non-TUI, width/theme, and animation lifecycle

- **Given:** Source and built entries in both load orders, non-TUI mode, narrow/Unicode/control-character inputs, theme switches, and view disposal during held execution.
- **When:** Goals execute, animate, switch themes, and dispose/invalidate while late callbacks arrive.
- **Then:** Default delegate API clients are unaffected; unsupported integration fails visibly; animation runs only for observed active worker/reviewer execution and stops immediately on transition/disposal; late ticks/callbacks never repopulate replacement scopes.

## Decisions

- **Choice:** Independent `packages/pi-goal/` consuming `pi-delegate`'s public API with invocation-scoped compact-row suppression instead of global muting or deep imports.
- **Reason/source:** Preserves package independence ([ADR 0010](../adr/0010-independent-workspace-packages.md)), shared admission/accounting ([ADR 0006](../adr/0006-runtime-concurrency-and-delegated-usage.md)), and query-only background delivery ([ADR 0021](../adr/0021-query-only-background-result-retrieval.md)).
- **Choice:** Global JSONL journals under `$PI_CODING_AGENT_DIR/goals/` rather than project-local `.pi/` files.
- **Reason/source:** Keeps goal bookkeeping out of project repositories while following Pi's global agent-root convention.
- **Choice:** Mandatory fresh independent review and runtime-owned Start/Cancel confirmation.
- **Reason/source:** Prevents self-authorization and ensures worker completion alone never marks a goal complete.

## Out of Scope

- General DAG workflow engines, multi-level recursive agents, automatic saved-goal resumption, objective/criteria revision after start, archival/picker dashboards, project-local goal bookkeeping, `pi-open-tui` dependency, or global delegate UI muting.
