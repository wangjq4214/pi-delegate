# `/btw` multi-turn chat in a centered overlay

**Updated:** 2026-11-20
**Sources:** Standalone `pi-btw` package using the public `pi-delegate` consumer API and default delegate tool inheritance; centered floating multi-turn overlay replacing the earlier right-side single-question design.
**ADRs:** [ADR 0010](../adr/0010-independent-workspace-packages.md), [ADR 0020](../adr/0020-instance-local-user-message-layout-adaptation.md)

## Requirements

1. **Open a chat before asking.** In the Pi TUI, bare `/btw` opens a centered floating chat and focuses its input, including on first use. If the chat is already open, focus its input. Opening it without a question neither shows a usage notification nor submits a request. Enter in the chat input submits the question to the side chat, not the main editor. The overlay may cover part of the main view but does not reserve columns or reflow the main chat.
2. **Keep the quick-ask shortcut.** `/btw <question>` submits that question to the same side chat and shows the centered overlay without stealing focus from the main editor or waiting for the answer before returning control.
3. **Support follow-ups.** The overlay shows the conversation, including questions, answers, and the current invocation's status or failure. Follow-ups can refer to previous exchanges in that side chat. Esc from the focused overlay hides it and returns focus to the main editor without clearing the conversation. Reopening on the same branch in the same session lets the user continue. Switching branch or session clears the side chat; results from the old chat must not appear in the new one. No durable side-chat history is required.
4. **Keep context one-way.** At submission, the side request can reference a bounded snapshot of recent user and assistant text from the current main branch, along with preceding side-chat exchanges for follow-ups. Do not forward the full main transcript, main tool outputs, or other branches. Side-chat questions and answers do not enter the main transcript or future main-model context, and completion does not start a main turn. The exact snapshot bound is not prescribed.
5. **Keep delegate behavior unchanged.** Use the same tool registration, active-tool restoration, and exclusions as ordinary delegation in the same parent session. `pi-btw` does not add a tool policy or change the parent tool set. This is not read-only or a workspace sandbox: inherited tools can have side effects. Suppress only the compact Agents row for the side-chat invocation; ordinary delegate presentation, records, and accounting remain unchanged.

## Solution

Use the public Pi custom overlay interface for centered placement and focus control, and delegate execution through the public `pi-delegate` API's `execute()` contract with consumer-managed presentation.

### Seams

| Seam                | Connects                            | Expects                                                                 | Provides                                                                                                                  |
| ------------------- | ----------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Overlay and context | Pi TUI → `pi-btw`                   | Public custom overlay interface and current main-branch text            | Centered overlay, focused input, branch/session-scoped side history, read-only main-branch snapshot                       |
| Delegated execution | `pi-btw` → public `pi-delegate` API | Question, scoped dialogue context, consumer-managed presentation option | Invocation progress, terminal answer or failure, suppressed compact Agents row, unchanged delegate records and accounting |

## End-to-End Tests

### Open and ask from an empty side chat

- **Given:** First use of `/btw` in a Pi TUI session.
- **When:** Run bare `/btw`, type a question, and press Enter.
- **Then:** A centered overlay opens with a focused input and no usage notification or request; submitting shows the question, status, and answer or truthful failure; the main chat does not reflow or receive a turn.

### Close, reopen, and follow up

- **Given:** A completed exchange in the side chat overlay.
- **When:** Press Esc, then run `/btw` again and ask a follow-up referring to the earlier answer.
- **Then:** Esc returns focus to the main editor without clearing history; reopening focuses the side input with prior exchanges visible and usable as follow-up context.

### Isolate branch and session changes

- **Given:** Side-chat history or an in-flight side request on the current branch/session.
- **When:** Switch branches or sessions and open `/btw`.
- **Then:** Previous exchanges are cleared and not forwarded to new requests; results from an old in-flight request do not populate the new chat.

### Preserve quick ask and one-way context

- **Given:** Recent current-branch dialogue and an abandoned branch or main tool outputs.
- **When:** Run `/btw <question>` referring to recent current-branch dialogue.
- **Then:** The question runs in the centered chat while the main editor keeps focus; only bounded current-branch text is forwarded (no abandoned-branch material or main tool outputs); neither question nor answer enters the main transcript or next main-model request.

### Verify inheritance and coexistence

- **Given:** A parent session with active/discoverable tools and exclusions.
- **When:** Run a side request alongside an ordinary delegate invocation.
- **Then:** Both receive the same registered tools, active subset, and exclusions, with normal delegate records and accounting; only the side request suppresses its own compact Agents row.

## Decisions

- **Choice:** Centered floating multi-turn overlay with bare `/btw` as interactive entry and `/btw <question>` as non-focus-stealing shortcut.
- **Reason/source:** Supersedes right-side single-question placement without requiring a split layout, host layout patch, or `pi-open-tui` dependency.
- **Choice:** Reuse public `pi-delegate` API and default tool inheritance without adding a read-only tool policy.
- **Reason/source:** Avoids a second task runner or custom tool-loading policy; inherited tools can have side effects.

## Out of Scope

- Durable cross-session side-chat persistence, answer streaming, read-only tool sandboxing, split-pane host layout patches, or `pi-open-tui` runtime dependency.
