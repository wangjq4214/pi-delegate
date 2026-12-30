# Project Context

## Concepts

### ThinkingPeek

- **Definition:** An Open TUI capability presenting the current assistant message's actual thinking titles as a bounded chronological tree in Pi's native collapsed thinking label.
- **Synonyms:** Thinking Preview, Reasoning Peek
- **Constraints:** Its On/Off control replaces raw-body row modes; native expansion remains the owner of full original reasoning.

### DynamicSpinner

- **Definition:** Thinking animation driven by a demand subscription to the shared UI refresh owner, independent of stream-chunk delivery.
- **Synonyms:** Thinking Ticker, TickerTimer
- **Constraints:** Stops when the thinking segment ends or is cleared; does not own a separate periodic timer.

### MilestoneExtraction

- **Definition:** Display-only extraction of explicit Markdown headings, step/phase titles, and standalone whole-line bold titles from actual cumulative thinking.
- **Synonyms:** Phase Extraction, Reasoning Milestone
- **Constraints:** Excludes ordinary guide-word prose, partial inline bold, and code/quoted examples. Titles describe model text, not verified task progress; a transition does not establish a successful earlier stage.

### StreamingDuration

- **Definition:** Measured elapsed duration from the first actual thinking chunk until that segment ends, independently of tool-call and whole-run intervals.
- **Synonyms:** Elapsed Timing, Thinking Duration
- **Constraints:** Shared refresh updates its presentation; the final duration is frozen when thinking ends and is never reconstructed for historical/replayed messages.

### CollapsedThinkingSummary

- **Definition:** A single-row collapsed label retained on its own native message component after a thinking segment ends, showing its latest available title, frozen measured duration, and evidence-based end-state mark (`completed`, `interrupted`, `failed`, or neutral ended).
- **Synonyms:** Completed Thinking Label
- **Constraints:** Survives settlement and subsequent user/assistant messages while their title/timing state starts fresh; feature disablement or explicit session/UI teardown can restore native labels. Not a cross-message progress accumulator or task-acceptance claim.

### SanitizedThinkingPreview

- **Definition:** Sanitized display title text with Markdown markers and terminal control sequences removed before display-column-aware clipping.
- **Constraints:** Raw reasoning-body previews are not shown; original reasoning remains unchanged and natively expandable.

### UiRefresh

- **Definition:** The session-scoped scheduling owner shared by extension-owned Workline, enhanced-tool elapsed presentation, and thinking animation.
- **Synonyms:** Shared UI Refresh, UI Refresh Scheduler
- **Constraints:** Services cadence-aware demand, coalesces render channels, and stops periodic wakeups when idle, without merging elapsed measurements or taking over external-data polling or host/third-party timers.
