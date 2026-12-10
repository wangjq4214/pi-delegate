import assert from "node:assert/strict";
import test from "node:test";
import type { ExtensionAPI, ToolDefinition } from "@earendil-works/pi-coding-agent";
import { captureOnlyApi } from "../src/tool-presentation.ts";

// Host builtin factories may use API members beyond `registerTool` while loading. Codemode 1.9.0
// registers a `before_agent_start` handler, which previously aborted the whole extension load.
test("capture-only API tolerates registration calls beyond registerTool", () => {
	const captured: string[] = [];
	const pi = captureOnlyApi((tool) => captured.push(tool.name));

	pi.on("before_agent_start", () => {});
	pi.registerTool({ name: "codemode" } as unknown as ToolDefinition);
	pi.registerCommand("capture", { handler: async () => {} });
	assert.equal(typeof pi.getSettings(), "function");

	assert.deepEqual(captured, ["codemode"]);
});

test("capture-only API still reports its captured tool definitions to the caller", () => {
	const seen: unknown[] = [];
	const pi: ExtensionAPI = captureOnlyApi((tool) => seen.push(tool));
	const definition = { name: "tool" } as unknown as ToolDefinition;

	pi.registerTool(definition);

	assert.deepEqual(seen, [definition]);
});
