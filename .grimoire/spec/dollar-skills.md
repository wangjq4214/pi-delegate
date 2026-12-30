# Dollar skill selection and injection

**Updated:** 2026-10-23
**Sources:** Independent `pi-dollar-skills` extension providing Codex-like `$skill-name` discovery, inline/multi-skill full instruction injection, and native-style multi-skill card presentation.
**ADRs:** [ADR 0010](../adr/0010-independent-workspace-packages.md), [ADR 0026](../adr/0026-independent-dollar-skill-extension.md), [ADR 0027](../adr/0027-extension-owned-multi-skill-presentation.md)

## Requirements

1. **Independent extension:** Deliver the capability as an independent Pi extension (`packages/pi-dollar-skills/`), usable without `pi-delegate` or `pi-open-tui`.
2. **Hide skills from `/` without unloading:** In the interactive editor, `/` command suggestions must omit skill entries while retaining ordinary commands. Hiding suggestions must not unload skills or remove Pi's automatic skill-matching capability.
3. **`$` skill discovery and filtering:** Typing `$` must offer available skills with their names and descriptions. Continuing to type a skill name must filter the candidates.
4. **Non-submitting insertion:** Accepting a candidate must insert a `$skill-name` reference into the editor so the user can continue composing. Selection alone must not submit the request.
5. **Leading and inline references:** Skill references must work both at the start of a message and within prose (e.g., `Use $grimoire-review to inspect these changes`).
6. **Full instruction injection:** Submitting a message containing a skill reference must load the skill's full instructions and inject them into the model-bound context along with its location so relative references can be resolved. Passing only the name or asking the model to locate the skill does not satisfy this requirement.
7. **Multi-skill and attachment preservation:** A single message must support references to multiple skills. Each referenced skill's full instructions and location must reach the model together with the user's surrounding request and attached images.
8. **Multi-skill presentation:** Interactive multi-skill submissions render each invoked skill as a native-style expandable/collapsible card alongside the user request, compatible with both native Pi and Open TUI without making Open TUI a prerequisite. Single-skill and non-TUI submissions retain ordinary input transformation.
9. **Public host API boundary:** Do not modify Pi host source or installed files, or replace the active editor. Coexist with both the native editor and Open TUI through public host extension APIs (`addAutocompleteProvider`, `getCommands`, `input` transform, and public message-renderer APIs).

## Solution

Compose skill discovery with the host's autocomplete provider: filter skill commands out of `/` suggestions and supply skill candidates for `$` triggers. At submission, resolve referenced skills from the current Pi session and inject their complete instructions and locations without losing the surrounding request or images. For interactive multi-skill submissions, emit one custom session message rendered through the public message-renderer API composing Pi's exported `SkillInvocationMessageComponent` and `UserMessageComponent`, so both native Pi and Open TUI present distinct expandable skill cards while converting to one model-facing User message.

### Seams

| Seam                     | Connects                                          | Expects                                                    | Provides                                                                       |
| ------------------------ | ------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Skill discovery          | Pi session → extension                            | Available skill identity, description, and source location | Candidate metadata and instruction resolution                                  |
| Autocomplete composition | Active editor / host provider ↔ extension         | Current text, cursor, and existing suggestions             | Filtered `/` suggestions, `$` skill candidates, and `$skill-name` insertion    |
| Submission preparation   | User input → extension → Pi/model context         | Request text, skill references, and optional images        | Full referenced instructions with locations, retaining user request and images |
| Multi-skill rendering    | Extension custom message → Pi / Open TUI renderer | Skill snapshots, request text, and attachments             | Native-style expandable skill cards compatible with native Pi and Open TUI     |
| Editor coexistence       | Pi / Open TUI ↔ extension                         | Host-managed active editor                                 | Skill interaction without replacing that editor                                |

## End-to-End Tests

### Slash discovery excludes only skills

- **Given:** An interactive session has available skills and ordinary slash commands.
- **When:** The user opens `/` command suggestions.
- **Then:** Skill entries are absent, ordinary commands remain available, and skills stay loaded for Pi's automatic matching.

### Dollar selection and continued composition

- **Given:** Multiple available skills with names and descriptions.
- **When:** The user types `$`, filters by partial name, and accepts a candidate.
- **Then:** `$skill-name` is inserted, the user can continue typing, and no request is submitted on selection.

### Full injection on submission (leading and inline)

- **Given:** An available skill with known instruction text and source location.
- **When:** The user submits `$skill-name <request>` or `Use $skill-name to inspect these changes`.
- **Then:** The model-bound context contains the full skill instructions, its location, and the preserved surrounding request.

### Multiple skills, attachments, and card presentation

- **Given:** Two distinct available skills and an attached image.
- **When:** The user submits one message referencing both skills with surrounding prose and the image.
- **Then:** Both full instruction sets, locations, surrounding prose, and image reach the model; in interactive TUI (native Pi and Open TUI), each skill renders as an expandable card without losing the request.

### Native editor and Open TUI coexistence

- **Given:** The extension enabled with the native editor and separately alongside Open TUI.
- **When:** The user performs `/` discovery, `$` selection, editing, and submission.
- **Then:** Behavior is consistent without replacing the active editor or modifying host files.

## Decisions

- **Choice:** Independent extension using public host APIs without replacing the active editor.
- **Reason/source:** Preserves editor coexistence with native Pi and Open TUI; [ADR 0026](../adr/0026-independent-dollar-skill-extension.md).
- **Choice:** Extension-owned custom message composing exported `SkillInvocationMessageComponent` and `UserMessageComponent` for interactive multi-skill presentation.
- **Reason/source:** Pi's native `parseSkillBlock()` recognizes only one leading skill block; [ADR 0027](../adr/0027-extension-owned-multi-skill-presentation.md).

## Out of Scope

- Replacing Pi's editor, modifying host source/install files, migrating historical session entries, or exhaustive Codex UI/syntax parity beyond the confirmed skill interaction.
