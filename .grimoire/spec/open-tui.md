# Open TUI presentation and layout

**Updated:** 2026-11-20
**Sources:** Consolidated living contract from `0011-open-tui-tool-call-presentation.md`, `0013-configurable-tool-call-box-borders.md`, `0014-structured-thinking-block-presentation.md`, `0018-unified-footer-extension-status-management.md`, and `0022-inline-reply-status-capsules.md`.
**ADRs:** [ADR 0010](../adr/0010-independent-workspace-packages.md), [ADR 0011](../adr/0011-import-upstream-open-tui-extension.md), [ADR 0013](../adr/0013-host-evidenced-open-tui-run-outcomes.md), [ADR 0015](../adr/0015-extension-local-cursor-output-adaptation.md), [ADR 0018](../adr/0018-public-host-tool-renderer-composition.md), [ADR 0019](../adr/0019-universal-tool-presentation-with-specialized-composition.md), [ADR 0020](../adr/0020-instance-local-user-message-layout-adaptation.md), [ADR 0023](../adr/0023-independent-user-and-tool-presentation-configuration.md), [ADR 0024](../adr/0024-structured-thinking-presentation-and-dynamic-spinner.md), [ADR 0025](../adr/0025-shared-open-tui-ui-refresh-ownership.md)

## Requirements

### R1. Universal compact tool-call presentation and codemode parent card

1. **Public renderer composition:** Use Pi 1.1.0+'s public `registerToolRenderer` API. Do not re-register tools, replace execution, patch private tool components, or mutate model-facing arguments/results, permissions, or transcript entries. On unsupported hosts, retain native presentation with an explicit capability notice.
2. **Universal coverage:** When enhanced Tool presentation is enabled, style every tool call presented by the host (native, edit/search, delegate, computer-use, MCP, and future extension tools) without a styling-name allowlist. Use verified tool-specific summaries when schemas are known and conservative generic summaries when unknown; never guess targets or outcomes from names or arbitrary output.
3. **Scannable summaries and recoverable details:** Present status, tool name, target/generic argument summary, output/error preview, measurable duration (never fabricated for historical/unavailable timings), and expansion access. Preserve existing specialized renderer capabilities (diffs, images, buttons, controls, metadata) without flattening them. Classify tool errors only from reliable host error evidence, never from output keywords, and never infer overall Workline outcome from an individual tool error.
4. **Compact warning folding:** In compact Tool layout while collapsed, fold tool-result warnings/notices and saved full-output paths (truncation, result/line-limit notices, text or structured metadata) into details; expose them on expansion and re-hide on collapse without deleting underlying data. Do not suppress real execution errors, normal-layout notices, or global capability notices.
5. **Codemode parent card:** Render host `codemode` as one parent card containing observed child-call progress, script access, and parent output — never duplicate child calls as top-level messages. Apply unified child-row styling to all observed children; prioritize running/failed children in compact view while preserving call order and indicating overflow. Keep script outcome, child outcomes, and overall Agent-run outcome distinct; measure parent wall time rather than summing parallel child durations; do not invent completion percentages or additionally cache raw child results beyond host-provided metadata.
6. **Running stability and isolation:** Keep active calls in their owning presentation without auto-merging unrelated top-level calls. Isolate concurrent calls and session/branch scopes; respect display-column widths (Unicode/Chinese/emoji) across regular and fullscreen modes.

### R2. Independent User/Skill and Tool presentation configuration and borders

1. **Separate ownership:** Expose User/Skill presentation settings independently from Tool presentation settings in `/open-tui` (supporting English and Chinese). Changing one category must never implicitly alter the other. Skill invocation cards belong to the User/Skill category. Assistant output and thinking preview are untouched by either.
2. **Controls:** Tool settings expose independent enhancement and compression On/Off switches, plus a border-style selector including Off (hiding subsequent border options without deleting saved values). User/Skill settings expose a single enable switch (Off restores native presentation and hides sub-options; On exposes style/edge/color controls).
3. **Four optional edges:** Both groups independently support top, bottom, left, and right edges with per-edge character overrides and presets (`single`, `bold`, `double`, `dashed`, `custom`). Right edges are optional; adjoining preset edges connect cleanly; Tool framing wraps call header and result as one visual unit.
4. **Color semantics:** Each group has independent color configuration. Tool borders support both status-based coloring (from reliable host execution status) and fixed theme color. User/Skill colors never derive from Tool execution state.
5. **Layout, input, and image safety:** Account for vertical edge widths and insets before wrapping so right edges align across resize and expansion; preserve image protocol rows and mouse/focus routing for Skill and Tool controls. Retain public Tool composition vs reversible instance-local User adaptation ([ADR 0020](../adr/0020-instance-local-user-message-layout-adaptation.md)).
6. **New-install defaults vs upgrade preservation:** New installations use the captured compact left-rail baseline (no right borders, disabled Tool double-line box preserved dormantly, bar cursor, minimal editor border, detached Workline). Upgrading, starting, or reloading must never overwrite or rewrite an existing config file or apply changed new-install defaults to existing/partial legacy files (`messageLayout` continues to work compatibly until an explicit category edit is saved).

### R3. Bounded thinking title trees and shared session-scoped UI refresh

1. **Title extraction:** Populate the collapsed thinking tree only from explicit Markdown headings, explicit step/phase titles, or standalone whole-line bold titles (`**Title**`) in actual cumulative thinking. Exclude ordinary guide-word prose, partial inline bold, fenced/indented code, and quoted examples. Strip display-only Markdown markers and terminal control sequences; never modify stored reasoning or call a model to summarize.
2. **Bounded 5-row tree:** Show at most 1 status root + the latest 4 titles in chronological order (5 rows max, no overflow row, consecutive duplicates deduplicated). Earlier titles never receive completion checks merely because a later title appears. When no title exists, show status and duration only; never show raw thought text. Native expansion remains the owner of full reasoning.
3. **Timing, spinner parity, and persistent per-message summaries:**
   - Measure each thinking segment from its first actual thinking chunk; share duration formatting with other elapsed UI consumers without merging measurements.
   - While Think and Workline's normal working indicator are both active, their spinners must visibly advance at the same speed (using Workline's working spinner as reference), unaffected by extra renders or stream deltas.
   - Status/outcome and elapsed duration have width priority over title text (long titles clip/drop before time disappears).
   - When thinking ends, freeze duration and collapse to 1 row (`icon + end-state mark + latest title + frozen duration`) using reliable message/segment evidence (`completed`, `interrupted`, `failed`, or neutral ended). Retain each completed summary on its own native message component across settlement and subsequent user/assistant messages; new messages reset only their message-local state, while feature disablement or session/UI teardown may restore native labels. Never reconstruct historical/replayed timings.
4. **Shared periodic UI refresh:** Workline, enhanced-tool elapsed presentation, and thinking title trees share one session-scoped scheduling owner (`ui-refresh.ts`) with demand-based subscriptions, per-consumer cadences, same-round render coalescing, immediate event-driven invalidation, and idle wakeup stop. Measurements remain independent; Git/runtime reads stay under `LatestRefresh` async coalescing; host/third-party timers are never intercepted.
5. **Configuration compatibility:** Expose an On/Off control for thinking title trees. Map legacy `thinkingPeek.lines: 0` → Off and `1 | 2` → On without forcing a startup config rewrite.

### R4. Unified two-row Footer extension status management

1. **Generic status channel:** Discover keyed third-party statuses from Pi's public `setStatus()` channel without per-extension adapters, allowlists, or semantic parsing of status text. Manage only Footer statuses — not third-party Widgets, headers, or overlays.
2. **Two logical rows with priority folding:** In unified mode, built-in Footer content and eligible extension statuses share the existing two logical Footer rows (never adding a third row). In `inlineFooter` mode, logical row 1 maps to the editor top border and logical row 2 to the bottom border, with no extra status rows below the editor.
3. **Per-item controls and overflow:** Expose per-key visibility, logical-row placement, and priority controls in `/open-tui` (persisted by key). Default settings prioritize built-in Footer content over third-party items; fold lower-priority items into `+N` (counting only space-omitted eligible items, never hidden or cleared items) and expose full published content via a discoverable `/open-tui` detail panel. Preserve producer colors/text within the terminal-control sanitization boundary.
4. **Explicit adoption for existing users:** New installations default to unified Footer layout; existing configurations keep legacy separate extension-status rows untouched until the user explicitly enables unified layout in `/open-tui`.

### R5. Inline Assistant reply status capsules

1. **Typed inline markers:** Render complete Markdown markers `**[category: label]**` in Assistant reply bodies at their original positions as compact filled capsules with rounded ends sharing one continuous background, leaving surrounding Markdown normal. Supported category keys: `success` (green), `failure` (red), `warning` (yellow), `action` (blue). Display the model-supplied label (in the reply's language), not the category key. Old fixed-label markers (e.g., `**[Success]**`, `**[成功]**`) remain ordinary Markdown.
2. **Default-off control and guidance:** Provide a default-off switch in Open TUI Features that both injects model guidance for the typed marker format and enables capsule rendering. Disabling removes guidance and restores ordinary Markdown (including on saved replies) without mutating stored messages or model-bound history.
3. **Icon modes:** Provide independent **Text**, **Nerd Font**, and **None** icon choices retaining the filled semantic capsule; Text and None must not require a Nerd Font for capsule ends or show missing-glyph boxes.
4. **Streaming and safety:** Render markers only once complete during streaming; leave code blocks, quoted examples, User messages, and thinking content unchanged; wrap cleanly within terminal width. Integrate via Pi's public `registerMarkdownTransformer` (native fallback on unsupported hosts). A status capsule reports model text, never verified acceptance, run-outcome overrides, or dialog/pause actions.

## Solution

`packages/pi-open-tui/` layers presentation enhancements over Pi using public extension APIs (`registerToolRenderer`, `registerMarkdownTransformer`, `setHiddenThinkingLabel`, Footer status APIs, `/open-tui` settings) plus two narrowly scoped, reversible instance-local compatibility adapters where Pi lacks public seams (cursor output ordering per [ADR 0015](../adr/0015-extension-local-cursor-output-adaptation.md) and User/Skill layout per [ADR 0020](../adr/0020-instance-local-user-message-layout-adaptation.md)), coordinated by one session-scoped `UiRefresh` scheduler ([ADR 0025](../adr/0025-shared-open-tui-ui-refresh-ownership.md)).

### Seams

| Seam                      | Connects                                             | Expects                                                              | Provides                                                                                     |
| ------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Tool renderer composition | Pi host renderer chain ↔ `tool-presentation.ts`      | Public `registerToolRenderer`, `next()`, execution/codemode metadata | Universal compact/expanded cards, folded compact notices, preserved third-party capabilities |
| Settings & compatibility  | `/open-tui` ↔ `~/.pi/agent/open-tui.json`            | New-install snapshot, legacy/partial configs, explicit user edits    | Independent User/Skill, Tool, Footer, Thinking, and Capsule prefs without startup rewrites   |
| Shared UI refresh         | Workline, Tools, Thinking ↔ `ui-refresh.ts`          | Demand subscriptions, consumer cadences, lifecycle resets            | Coalesced periodic ticks, idle stop, independent elapsed measurements                        |
| Footer status layout      | Pi `setStatus()` → `footer.ts` / `editor.ts` & panel | Keyed status text, theme, width, per-item prefs                      | Two-row unified layout (regular & inline), `+N` overflow, full-content panel                 |
| Reply status capsules     | Pi Assistant Markdown → `reply-status-capsules.ts`   | `registerMarkdownTransformer`, streaming state, width, icon mode     | In-place filled semantic capsules for complete typed markers only                            |

## End-to-End Tests

### Universal tools, compact warning folding, and codemode

- **Given:** Native, edit/search, delegate, MCP/unknown tools, a specialized third-party renderer with controls/images, and a codemode call with mixed child outcomes.
- **When:** Render collapsed/expanded in compact and normal layouts, and on an unsupported host.
- **Then:** All tools receive unified styling; compact collapsed calls fold truncation/limit notices and full-output paths and restore them on expansion; specialized controls/images remain usable; codemode nests children with distinct script/child/run outcomes; unsupported hosts fall back natively with a notice.

### Independent User/Skill vs Tool borders and upgrade safety

- **Given:** New-install (no config), full legacy config, and partial legacy config with User, Skill, Tool, and Assistant messages.
- **When:** Initialize, reload without edits, then explicitly edit User/Skill and Tool borders/colors independently and resize.
- **Then:** Existing/partial configs remain byte-unchanged with prior appearance; new installs match the captured baseline; category edits affect only their own scope; four-edge frames fit terminal columns and preserve Skill click-to-expand and images.

### Thinking title tree, spinner parity, and shared refresh

- **Given:** Active thinking with headings/step titles/standalone bold titles, guide-word prose, code examples, a 40-char Chinese title at 77 columns, concurrent Workline/Tool timers, and subsequent plain/thinking messages.
- **When:** Stream, stall without deltas, complete/interrupt/fail, and dispose/reset session.
- **Then:** At most 4 chronological titles (5 rows max) render; elapsed time never disappears before title clips; Think and Workline spinners match speed via one shared refresh owner that stops when idle; completed summaries persist on their own components across subsequent messages; Git/runtime snapshots are never polled by UI ticks.

### Unified Footer extension statuses

- **Given:** New install and pre-upgrade config, multiple keyed `setStatus()` producers, narrow terminal width, and `inlineFooter` toggled on/off.
- **When:** Producers update/clear statuses and the user configures visibility, logical row, and priority in `/open-tui`.
- **Then:** New installs use 2 rows with `+N` overflow and recoverable panel content; existing configs retain legacy layout until opted in; inline mode maps rows 1–2 to top/bottom editor borders with no extra rows; Widgets remain unmanaged.

### Inline reply status capsules

- **Given:** Feature off by default, then enabled across Text, Nerd Font, and None icon modes, with streaming typed markers (`success`, `failure`, `warning`, `action`), Chinese labels, old fixed-label markers, code/quoted examples, and saved replies.
- **When:** Stream, switch icon modes, and toggle the feature off and back on.
- **Then:** Only complete typed markers in Assistant bodies render as filled capsules; Text/None avoid missing-glyph ends; disabling restores ordinary Markdown and removes guidance without mutating saved history.

## Decisions

- **Choice:** Public host APIs (`registerToolRenderer`, `registerMarkdownTransformer`, `setHiddenThinkingLabel`) as primary seams; reversible instance-local adapters strictly limited to cursor output ([ADR 0015](../adr/0015-extension-local-cursor-output-adaptation.md)) and User/Skill layout ([ADR 0020](../adr/0020-instance-local-user-message-layout-adaptation.md)).
- **Reason/source:** Preserves host upgradeability and package independence ([ADR 0011](../adr/0011-import-upstream-open-tui-extension.md), [ADR 0018](../adr/0018-public-host-tool-renderer-composition.md), [ADR 0019](../adr/0019-universal-tool-presentation-with-specialized-composition.md)).
- **Choice:** Never overwrite or silently change existing users' configurations on upgrade ([ADR 0023](../adr/0023-independent-user-and-tool-presentation-configuration.md)).
- **Reason/source:** Preserves user customizations across independent User/Tool settings, thinking On/Off mapping, unified Footer opt-in, and default-off status capsules.
- **Choice:** Single session-scoped `UiRefresh` scheduling owner without merging elapsed measurements or polling external data ([ADR 0025](../adr/0025-shared-open-tui-ui-refresh-ownership.md)).
- **Reason/source:** Eliminates independent periodic timers while keeping Workline, Tool, and Thinking measurements truthful.

## Out of Scope

- Modifying Pi host source/installed files or global prototypes; coupling `pi-open-tui` to `pi-delegate` or `pi-goal`; mutating model-facing messages/execution/accounting; managing arbitrary third-party Widgets or whole-Footer replacements; caching raw codemode child outputs; automatic status severity inference or action workflows from reply capsules.
