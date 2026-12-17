// Claude's connector directory asks that a tool's description say what the tool does, with no word
// on other tools or on how the model should behave (2026-12-17); how to work goes in the server's
// instructions. Both servers' tests run `descriptionProblems` on every tool they list.

/** Every tool an assistant may meet beside one of ours: the local server's, the hosted one's, Figma's. */
export const TOOL_NAMES = [
    'create_draft',
    'open_document',
    'apply_commands',
    'get_document',
    'get_diagnostics',
    'match_zones',
    'calibrate',
    'source_to_plan',
    'attach_source',
    'flag',
    'render_preview',
    'frame_viewpoint',
    'furnish_zone',
    'save_document',
    'save_geojson',
    'figma_extract',
    'list_spaces',
    'create_space',
    'upload_link',
    'get_screenshot',
] as const;

/** Wording that tells the model what to do rather than saying what the tool does. */
const ADVICE = /\b(ask|tell) the person\b|\bcheck the result\b|\bonly when the person\b/i;

/** A tool as an MCP client lists it: what `descriptionProblems` reads. */
export interface ListedTool {
    name: string;
    description?: string | undefined;
    inputSchema?: unknown;
}

/** What breaks the rule in a tool's description or its input's descriptions; empty when nothing. */
export function descriptionProblems(tool: ListedTool): string[] {
    const texts = [tool.description ?? '', ...inputDescriptions(tool.inputSchema)];
    const text = texts.join('\n');
    const problems = TOOL_NAMES.filter(
        (other) => other !== tool.name && new RegExp(`\\b${other}\\b`).test(text),
    ).map((other) => `names ${other}`);
    const advice = ADVICE.exec(text);
    if (advice) problems.push(`advises: "${advice[0]}"`);
    return problems;
}

/** Every `description` in a JSON Schema, however deep. */
function inputDescriptions(node: unknown): string[] {
    if (Array.isArray(node)) return node.flatMap(inputDescriptions);
    if (!node || typeof node !== 'object') return [];
    return Object.entries(node).flatMap(([key, value]) =>
        key === 'description' && typeof value === 'string' ? [value] : inputDescriptions(value),
    );
}
