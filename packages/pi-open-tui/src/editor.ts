import {
	CustomEditor,
	type ExtensionAPI,
	type ExtensionContext,
	type KeybindingsManager,
} from "@earendil-works/pi-coding-agent";
import type { EditorTheme, TuiMouseEvent, TuiMouseEventResult, TUI } from "@earendil-works/pi-tui";
import { CURSOR_MARKER, truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";
import type { CursorStyle, EditorBorderStyle, OpenTuiConfig } from "./config.ts";
import { findBottomBorderIndex, isEditorBorderLine, stripAnsi } from "./utils.ts";
import { ThinkingLabelTarget } from "./thinking-label.ts";
import { installHostAdapters } from "./host-adapters.ts";

function fillLine(content: string, width: number): string {
	const truncated = truncateToWidth(content, Math.max(0, width), "");
	const pad = " ".repeat(Math.max(0, width - visibleWidth(truncated)));
	return `${truncated}${pad}`;
}

const CURSOR_STYLE_SEQUENCES: Partial<Record<CursorStyle, string>> = {
	bar: "\x1b[6 q",
	underline: "\x1b[4 q",
};
const DEFAULT_CURSOR_STYLE_SEQUENCE = "\x1b[0 q";
const EDITOR_FRAME_LEFT_INSET = 2;
const EDITOR_FRAME_HORIZONTAL_CHROME = EDITOR_FRAME_LEFT_INSET * 2;

export interface WorkingStatusIndicator {
	kind?: string;
	renderInBorder(width: number): string;
	renderSpinnerInBorder(width: number): string;
}

export interface WorklineRenderer {
	attached(): boolean;
	render(width: number, native?: WorkingStatusIndicator, compact?: boolean): string;
}

export interface InlineFooterLine {
	left: string;
	right: string;
}

export interface InlineFooterLines {
	top: InlineFooterLine;
	bottom: InlineFooterLine;
}

export interface InlineFooterRenderer {
	enabled(): boolean;
	render(width: number, kind?: keyof InlineFooterLines): InlineFooterLines | undefined;
}

// Pi 1.9 draws Editor cursors as opaque fake-cursor markers; older hosts used reverse video.
function removeSoftwareCursor(line: string, cursorMarker = ""): string {
	let consumed = false;
	const replaceCursor = (cursor: string): string => {
		const replacement = consumed ? cursor : `${cursorMarker}${cursor}`;
		consumed = true;
		return replacement;
	};
	return line
		.replace(/\x1b\[7m([\s\S]*?)\x1b\[0m/g, (_match, cursor: string) => replaceCursor(cursor))
		.replace(/\x1b_pi:fc\x07([\s\S]*?)\x1b_pi:\/fc\x07/g, (_match, cursor: string) => replaceCursor(cursor));
}

function configureCursor(tui: TUI, cursorStyle: CursorStyle): void {
	if (cursorStyle === "block") return;
	tui.setShowHardwareCursor(true);
	const sequence = CURSOR_STYLE_SEQUENCES[cursorStyle];
	if (sequence) tui.terminal.write(sequence);
}

export function roundedBorder(
	width: number,
	kind: "top" | "bottom",
	paint: (s: string) => string,
	sourceLine?: string,
	indicator?: WorkingStatusIndicator,
	borderStyle: EditorBorderStyle = "surround",
): string {
	if (width < 2) return paint(truncateToWidth(borderStyle === "minimal" ? "──" : kind === "top" ? "╭╮" : "╰╯", width, ""));
	const corners = borderStyle === "minimal" ? (["─", "─"] as const) : kind === "top" ? (["╭", "╮"] as const) : (["╰", "╯"] as const);

	if (kind === "top" && indicator) {
		const plain = sourceLine ? stripAnsi(sourceLine) : "";
		const scrollMatch = plain.match(/([↑↓]\s+\d+\s+more)/);
		const contentWidth = width - 2;
		let status = indicator.renderInBorder(Math.max(1, contentWidth - 5));
		let statusWidth = visibleWidth(status);
		if (statusWidth > 0) {
			const overflowLabel = scrollMatch ? ` ${scrollMatch[1]} ` : undefined;
			const overflowLabelWidth = overflowLabel ? visibleWidth(overflowLabel) : 0;
			const overflowStart = Math.floor((contentWidth - overflowLabelWidth) / 2);
			const canFitOverflow = () => overflowLabel !== undefined
				&& overflowLabelWidth + 2 <= contentWidth
				&& overflowStart - (3 + statusWidth + 1) >= 1;
			if (overflowLabel && !canFitOverflow()) {
				status = indicator.renderSpinnerInBorder(contentWidth);
				statusWidth = visibleWidth(status);
			}
			if (canFitOverflow()) {
				const leftBlockWidth = 3 + statusWidth + 1;
				return `${paint(`${corners[0]}── `)}${status}${paint(` ${"─".repeat(overflowStart - leftBlockWidth)}${overflowLabel}${"─".repeat(contentWidth - overflowStart - overflowLabelWidth)}${corners[1]}`)}`;
			}
			if (contentWidth >= statusWidth + 5) {
				return `${paint(`${corners[0]}── `)}${status}${paint(` ${"─".repeat(contentWidth - statusWidth - 4)}${corners[1]}`)}`;
			}
			status = indicator.renderSpinnerInBorder(contentWidth);
			statusWidth = visibleWidth(status);
			const prefixWidth = Math.min(3, Math.max(0, contentWidth - statusWidth));
			return `${paint(`${corners[0]}${"─".repeat(prefixWidth)}`)}${status}${paint(`${"─".repeat(Math.max(0, contentWidth - prefixWidth - statusWidth))}${corners[1]}`)}`;
		}
	}

	if (sourceLine) {
		const plain = stripAnsi(sourceLine);
		const scrollMatch = plain.match(/([↑↓]\s+\d+\s+more)/);
		if (scrollMatch) {
			const label = `─── ${scrollMatch[1]} `;
			const fill = Math.max(0, width - 2 - visibleWidth(label));
			return paint(`${corners[0]}${label}${"─".repeat(fill)}${corners[1]}`);
		}
	}

	return paint(`${corners[0]}${"─".repeat(Math.max(0, width - 2))}${corners[1]}`);
}

function trimTrailingSpaces(text: string): string {
	const ansiSuffix = text.match(/(?:\x1b\[[0-?]*[ -/]*[@-~])+$/)?.[0] ?? "";
	const content = ansiSuffix ? text.slice(0, -ansiSuffix.length) : text;
	return `${content.replace(/ +$/, "")}${ansiSuffix}`;
}

function inlineBorder(
	width: number,
	kind: "top" | "bottom",
	paint: (s: string) => string,
	renderLine: (width: number) => InlineFooterLine | undefined,
	sourceLine?: string,
	indicator?: WorkingStatusIndicator,
	borderStyle: EditorBorderStyle = "surround",
): string {
	if (width < 2) return paint(truncateToWidth(borderStyle === "minimal" ? "──" : kind === "top" ? "╭╮" : "╰╯", width, ""));

	const corners = borderStyle === "minimal" ? (["─", "─"] as const) : kind === "top" ? (["╭", "╮"] as const) : (["╰", "╯"] as const);
	const contentWidth = width - 2;
	const plain = sourceLine ? stripAnsi(sourceLine) : "";
	const scrollMatch = plain.match(/([↑↓]\s+\d+\s+more)/);
	const right = scrollMatch ? paint(` ${scrollMatch[1]} `) : "";
	let left = paint("─");

	if (kind === "top" && indicator) {
		const statusBudget = Math.max(1, contentWidth - visibleWidth(right) - 7);
		let status = indicator.renderInBorder(statusBudget);
		if (visibleWidth(status) > statusBudget) status = indicator.renderSpinnerInBorder(statusBudget);
		const leftBudget = Math.max(0, contentWidth - visibleWidth(right) - 1);
		status = truncateToWidth(status, Math.max(0, leftBudget - 4), "");
		if (visibleWidth(status) > 0) left = `${paint("── ")}${status}${paint(" ")}`;
	}

	const lineBudget = Math.max(0, contentWidth - visibleWidth(left) - visibleWidth(right) - 6);
	const line = renderLine(lineBudget);
	if (!line) return roundedBorder(width, kind, paint, sourceLine, indicator, borderStyle);
	const leftContent = trimTrailingSpaces(line.left);
	const rightContent = trimTrailingSpaces(line.right);
	if (visibleWidth(leftContent) === 0 && visibleWidth(rightContent) === 0) {
		return roundedBorder(width, kind, paint, sourceLine, indicator, borderStyle);
	}

	const leftCell = leftContent ? ` ${leftContent} ` : "";
	const rightCell = rightContent ? ` ${rightContent} ` : "";
	const fill = Math.max(1, contentWidth - visibleWidth(left) - visibleWidth(leftCell) - visibleWidth(rightCell) - visibleWidth(right) - 1);
	return `${paint(corners[0])}${left}${leftCell}${paint("─".repeat(fill))}${rightCell}${right}${paint("─")}${paint(corners[1])}`;
}

export class OpenTuiEditor extends CustomEditor {
	readonly embedWorkingStatus = true;
	private readonly getRail: () => string;
	private readonly getBorder: (s: string) => string;
	private embeddedWorkingStatusIndicator: WorkingStatusIndicator | undefined;
	private readonly inlineFooter: InlineFooterRenderer | undefined;
	private cursorStyle: CursorStyle;
	private borderStyle: EditorBorderStyle;
	private previewHardwareCursor = false;
	private readonly blockHardwareCursor: boolean;
	private readonly workline: WorklineRenderer | undefined;
	private detachedWorklineVisible = false;
	private readonly refreshHostAdapters: (() => void) | undefined;

	constructor(
		tui: TUI,
		editorTheme: EditorTheme,
		keybindings: KeybindingsManager,
		cursorStyle: CursorStyle = "block",
		inlineFooter?: InlineFooterRenderer,
		borderStyle: EditorBorderStyle = "surround",
		workline?: WorklineRenderer,
		refreshHostAdapters?: () => void,
	) {
		super(tui, editorTheme, keybindings, { paddingX: 0 });
		this.cursorStyle = cursorStyle;
		this.borderStyle = borderStyle;
		this.inlineFooter = inlineFooter;
		this.workline = workline;
		this.blockHardwareCursor = tui.getShowHardwareCursor?.() ?? false;
		this.refreshHostAdapters = refreshHostAdapters;
		configureCursor(tui, cursorStyle);
		// ponytail: route the frame through this.borderColor so Pi can recolor it
		// via updateEditorBorderColor() — bash mode ("! " prefix → green) and
		// thinking-level borders both flow through this one property.
		this.getRail = () => this.borderColor("│");
		this.getBorder = (s: string) => this.borderColor(s);
	}

	override invalidate(): void {
		// Pi invalidates the remounted tree before the first frame, even when its
		// transcript-exit mode switch intentionally skips terminal.start().
		this.refreshHostAdapters?.();
		super.invalidate();
	}

	override setPaddingX(_padding: number): void {
		// The custom rail owns the horizontal inset and keeps one stable text gap.
		super.setPaddingX(0);
	}

	override handleMouse(event: TuiMouseEvent): TuiMouseEventResult | undefined {
		if (this.detachedWorklineVisible && event.y >= 0 && event.y < 3) return { handled: true };
		if (event.width < EDITOR_FRAME_HORIZONTAL_CHROME) {
			return super.handleMouse({ ...event, y: event.y - (this.detachedWorklineVisible ? 3 : 0) });
		}
		return super.handleMouse({
			...event,
			x: event.x - EDITOR_FRAME_LEFT_INSET,
			y: event.y - (this.detachedWorklineVisible ? 3 : 0),
			width: event.width - EDITOR_FRAME_HORIZONTAL_CHROME,
		});
	}

	setWorkingStatusIndicator(indicator: WorkingStatusIndicator | undefined): void {
		this.embeddedWorkingStatusIndicator = indicator;
		this.tui.requestRender();
	}

	/** Sample the public native renderer, never its timer/frame internals. */
	getWorkingSpinner(): string | undefined {
		const indicator = this.embeddedWorkingStatusIndicator;
		if (!indicator || (indicator.kind && indicator.kind !== "working")) return undefined;
		try { return indicator.renderSpinnerInBorder(16); }
		catch { return undefined; }
	}

	setBorderStyle(borderStyle: EditorBorderStyle): void {
		this.borderStyle = borderStyle;
		this.tui.requestRender();
	}

	setCursorStyle(cursorStyle: CursorStyle): void {
		const styleChanged = cursorStyle !== this.cursorStyle;
		this.previewHardwareCursor = cursorStyle !== "block";
		this.cursorStyle = cursorStyle;
		if (styleChanged) {
			if (cursorStyle === "block") {
				this.tui.terminal.write(DEFAULT_CURSOR_STYLE_SEQUENCE);
				this.tui.setShowHardwareCursor(this.focused ? false : this.blockHardwareCursor);
			} else {
				configureCursor(this.tui, cursorStyle);
			}
		}
		this.tui.requestRender();
	}

	private renderBase(width: number): string[] {
		const renderedLines = super.render(width);
		if (this.cursorStyle === "block") {
			// Keep the software block, but no duplicate real cursor. Unfocused overlays
			// retain the host preference and their own CURSOR_MARKER ownership.
			const show = this.focused ? false : this.blockHardwareCursor;
			if (this.tui.getShowHardwareCursor?.() !== show) this.tui.setShowHardwareCursor?.(show);
			return renderedLines;
		}
		// Pi re-applies settings.showHardwareCursor after session_start (/reload,
		// /new, session switches). Non-block styles have no software cursor left to
		// fall back on, so re-assert the hardware cursor instead of losing it.
		if (!this.tui.getShowHardwareCursor()) configureCursor(this.tui, this.cursorStyle);

		// A focused overlay suppresses the editor's cursor marker. Preserve its
		// position only for the live settings preview, then clear it on refocus.
		let cursorMarker = this.previewHardwareCursor && !this.focused ? CURSOR_MARKER : "";
		if (this.focused) this.previewHardwareCursor = false;
		return renderedLines.map((line) => {
			const rendered = removeSoftwareCursor(line, cursorMarker);
			if (rendered !== line) cursorMarker = "";
			return rendered;
		});
	}

	render(width: number): string[] {
		this.refreshHostAdapters?.();
		const native = this.embeddedWorkingStatusIndicator;
		const indicator: WorkingStatusIndicator | undefined = this.workline ? {
			renderInBorder: (budget) => this.workline!.render(budget, native),
			renderSpinnerInBorder: (budget) => this.workline!.render(budget, native, true),
		} : native;
		const detached = this.workline?.attached() === false ? indicator?.renderInBorder(Math.max(0, width - 2)) ?? "" : "";
		this.detachedWorklineVisible = visibleWidth(detached) > 0;
		const prefix = this.detachedWorklineVisible ? ["", truncateToWidth(`  ${detached}`, width, ""), ""] : [];
		const borderIndicator = this.workline?.attached() === false ? undefined : indicator;
		if (width < EDITOR_FRAME_HORIZONTAL_CHROME) return [...prefix, ...this.renderBase(width)];

		const rail = this.borderStyle === "minimal" ? " " : this.getRail();
		const borderPaint = this.getBorder;
		// ponytail: 1-char rail + 1-char gap on each side = 4 chars of chrome.
		const innerWidth = Math.max(0, width - EDITOR_FRAME_HORIZONTAL_CHROME);
		const baseLines = this.renderBase(innerWidth);
		const bottomIdx = findBottomBorderIndex(baseLines);

		const result: string[] = [...prefix];
		const inlineFooter = this.inlineFooter?.enabled() === true;
		const renderInlineLine = (kind: "top" | "bottom", budget: number): InlineFooterLine | undefined =>
			this.inlineFooter?.render(budget, kind)?.[kind];
		result.push(inlineFooter
			? inlineBorder(width, "top", borderPaint, (budget) => renderInlineLine("top", budget), baseLines[0], borderIndicator, this.borderStyle)
			: roundedBorder(width, "top", borderPaint, baseLines[0], borderIndicator, this.borderStyle));

		for (let i = 1; i < bottomIdx; i++) {
			const line = baseLines[i] ?? "";
			if (isEditorBorderLine(line)) {
				result.push(`${rail} ${fillLine("", innerWidth)} ${rail}`);
			} else {
				result.push(`${rail} ${fillLine(line, innerWidth)} ${rail}`);
			}
		}

		result.push(inlineFooter
			? inlineBorder(width, "bottom", borderPaint, (budget) => renderInlineLine("bottom", budget), baseLines[bottomIdx], undefined, this.borderStyle)
			: roundedBorder(width, "bottom", borderPaint, baseLines[bottomIdx], undefined, this.borderStyle));

		for (let i = bottomIdx + 1; i < baseLines.length; i++) {
			result.push(baseLines[i]!);
		}

		return result.map((line) => truncateToWidth(line, width, ""));
	}
}

export function installEditor(
	_pi: ExtensionAPI,
	ctx: ExtensionContext,
	cursorStyle: CursorStyle = "block",
	inlineFooter?: InlineFooterRenderer,
	borderStyle: EditorBorderStyle = "surround",
	workline?: WorklineRenderer,
	userLayout?: { getConfig(): OpenTuiConfig; unavailable(): void },
	refreshThinkingLabel?: (targetChanged?: boolean) => void,
) {
	let activeTui: TUI | undefined;
	let activeEditor: OpenTuiEditor | undefined;
	let previousHardwareCursor: boolean | undefined;
	let currentCursorStyle = cursorStyle;
	let currentBorderStyle = borderStyle;
	let thinkingLabel: ThinkingLabelTarget | undefined;
	let hostAdapters: ReturnType<typeof installHostAdapters> | undefined;
	let disposed = false;
	let warned = false;
	const warnCursorOutput = () => {
		if (warned) return;
		warned = true;
		ctx.ui.notify?.("open-tui: cursor output adaptation unavailable on this host; using native cursor output", "warning");
	};
	const release = () => {
		hostAdapters?.cleanup();
		hostAdapters = undefined;
		if (activeTui) {
			if (currentCursorStyle !== "block") activeTui.terminal.write(DEFAULT_CURSOR_STYLE_SEQUENCE);
			if (previousHardwareCursor !== undefined) activeTui.setShowHardwareCursor(previousHardwareCursor);
		}
		activeTui = undefined;
		activeEditor = undefined;
	};

	ctx.ui.setEditorComponent((tui, editorTheme, keybindings) => {
		if (disposed) throw new Error("Open TUI editor has been removed");
		// A host may call the factory again: restore the old instance before capturing preferences.
		release();
		activeTui = tui;
		thinkingLabel = new ThinkingLabelTarget(tui);
		refreshThinkingLabel?.(true);
		previousHardwareCursor = tui.getShowHardwareCursor();
		hostAdapters = installHostAdapters(tui, warnCursorOutput, userLayout && {
			...userLayout, getTheme: () => ctx.ui.theme,
		});
		try {
			activeEditor = new OpenTuiEditor(tui, editorTheme, keybindings, currentCursorStyle, inlineFooter, currentBorderStyle, workline,
				() => { hostAdapters?.refresh(); refreshThinkingLabel?.(); });
			return activeEditor;
		} catch (error) {
			release();
			throw error;
		}
	});
	return {
		requestRender(): void {
			hostAdapters?.refresh();
			activeTui?.requestRender();
		},
		invalidateTranscript(): void {
			activeTui?.invalidate();
			activeTui?.requestRender();
		},
		getViewportWidth(): number | undefined {
			const columns = activeTui?.terminal?.columns;
			return typeof columns === "number" && Number.isFinite(columns) ? Math.max(1, Math.floor(columns)) : undefined;
		},
		getWorkingSpinner(): string | undefined {
			return activeEditor?.getWorkingSpinner();
		},
		setLatestHiddenThinkingLabel(label: string, requestRender = true): boolean {
			return thinkingLabel?.set(label, requestRender) ?? false;
		},
		resetHiddenThinkingLabelTarget(): void {
			thinkingLabel?.reset();
		},
		setBorderStyle(nextBorderStyle: EditorBorderStyle): void {
			currentBorderStyle = nextBorderStyle;
			activeEditor?.setBorderStyle(nextBorderStyle);
		},
		setCursorStyle(nextCursorStyle: CursorStyle): void {
			currentCursorStyle = nextCursorStyle;
			activeEditor?.setCursorStyle(nextCursorStyle);
		},
		cleanup(): void {
			if (disposed) return;
			disposed = true;
			thinkingLabel = undefined;
			try {
				ctx.ui.setEditorComponent(undefined);
			} finally {
				release();
			}
		},
	};
}
