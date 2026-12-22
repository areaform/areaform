import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { Resvg } from '@resvg/resvg-js';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { Fetch } from './figma/figma.ts';
import { createServer, INSTRUCTIONS, WORKING_NOTES, type ServerOptions } from './server.ts';
import { descriptionProblems, TOOL_NAMES } from './toolDescriptions.ts';
import { png } from './testImages.ts';

async function connect(options: ServerOptions = {}) {
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    await createServer(undefined, options).connect(serverSide);
    const client = new Client({ name: 'test', version: '0.0.0' });
    await client.connect(clientSide);
    const call = async (name: string, args: Record<string, unknown> = {}) => {
        const result = (await client.callTool({ name, arguments: args })) as CallToolResult;
        const text = result.content[0]?.type === 'text' ? result.content[0].text : '';
        return {
            isError: result.isError ?? false,
            body: JSON.parse(text) as Record<string, unknown>,
        };
    };
    return { client, call };
}

describe('createServer', () => {
    it('lists the Draft tools', async () => {
        const { client } = await connect();
        const { tools } = await client.listTools();
        expect(tools.map((t) => t.name)).toEqual([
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
        ]);
    });

    it('gives every tool a title and all four hints, from what its handler does', async () => {
        const { client } = await connect();
        const { tools } = await client.listTools();
        for (const tool of tools) {
            expect(tool.title, tool.name).toBeTruthy();
            const hints = tool.annotations ?? {};
            for (const hint of [
                'readOnlyHint',
                'destructiveHint',
                'idempotentHint',
                'openWorldHint',
            ] as const) {
                expect(typeof hints[hint], `${tool.name}.${hint}`).toBe('boolean');
            }
            // A tool that only reads never destroys anything.
            if (hints.readOnlyHint) expect(hints.destructiveHint, tool.name).toBe(false);
        }
        const names = (hint: 'readOnlyHint' | 'destructiveHint' | 'openWorldHint') =>
            tools.filter((t) => t.annotations?.[hint]).map((t) => t.name);
        expect(names('readOnlyHint')).toEqual([
            'get_document',
            'get_diagnostics',
            'match_zones',
            'source_to_plan',
            'render_preview',
            'frame_viewpoint',
        ]);
        // Dropping the Draft, deleting Elements or Objects, or overwriting files on disk.
        expect(names('destructiveHint')).toEqual([
            'create_draft',
            'open_document',
            'apply_commands',
            'furnish_zone',
            'save_document',
            'save_geojson',
        ]);
        // Downloads an image by URL, or calls Figma's API.
        expect(names('openWorldHint')).toEqual(['attach_source', 'figma_extract']);
    });

    it('tells the agent how to work, and shows the Commands by example', async () => {
        const { client } = await connect();
        expect(client.getInstructions()).toBe(INSTRUCTIONS);
        expect(INSTRUCTIONS).toContain('Never guess the scale');
        const { tools } = await client.listTools();
        const apply = tools.find((t) => t.name === 'apply_commands')!;
        expect(apply.description).toContain('"type":"opening.add"');
    });

    // Claude's connector directory: a tool's description says what it does, with no word on
    // other tools or on how to behave; that goes in the instructions (2026-12-17).
    it('describes each tool on its own, with no other tool or advice in it', async () => {
        const { client } = await connect();
        const { tools } = await client.listTools();
        for (const tool of tools) {
            expect(TOOL_NAMES, 'a new tool goes in TOOL_NAMES').toContain(tool.name);
            expect(descriptionProblems(tool), tool.name).toEqual([]);
        }
        expect(client.getInstructions()).toContain(WORKING_NOTES);
    });

    it('reports a missing Draft as a tool error', async () => {
        const { call } = await connect();
        expect(await call('get_document')).toEqual({
            isError: true,
            body: { error: 'No Draft yet: call create_draft or open_document first' },
        });
    });

    it('builds a Draft through Commands', async () => {
        const { call } = await connect();
        const created = await call('create_draft', {
            name: 'Hall A',
            kind: 'exhibition',
            size: [30, 20],
        });
        expect(created.isError).toBe(false);
        expect(created.body).toHaveProperty('preset.categories');
        const levelId = (created.body as { document: { levels: { id: string }[] } }).document
            .levels[0]!.id;

        const applied = await call('apply_commands', {
            commands: [
                { type: 'wall.add', levelId, id: 'W', a: [0, 10], b: [30, 10], thickness: 0.2 },
            ],
        });
        expect(applied).toEqual({
            isError: false,
            body: { ok: true, applied: 1, diagnostics: [] },
        });

        const doc = await call('get_document');
        expect(doc.body).toHaveProperty('levels.0.walls.0.id', 'W');
        expect((await call('get_diagnostics')).body).toEqual([]);
    });

    it('returns a rejected batch as a tool error', async () => {
        const { call } = await connect();
        await call('create_draft', { name: 'Hall A', kind: 'exhibition' });
        const applied = await call('apply_commands', {
            commands: [
                { type: 'zone.add', levelId: 'nowhere', zone: { id: 'Z', shape: { outer: [] } } },
            ],
        });
        expect(applied.isError).toBe(true);
        expect(applied.body).toMatchObject({ ok: false, failedAt: 0 });
    });

    it('calibrates, converts points and attaches the Source image', async () => {
        const { call } = await connect();
        await call('create_draft', { name: 'Hall A', kind: 'exhibition' });
        const calibrated = await call('calibrate', {
            p1: [0, 0],
            p2: [100, 0],
            distance: 10,
            size: [300, 200],
        });
        expect(calibrated.body).toEqual({ scale: 0.1, planSize: [30, 20] });
        expect((await call('source_to_plan', { points: [[100, 50]] })).body).toEqual([[10, 15]]);

        const file = join(mkdtempSync(join(tmpdir(), 'areaform-mcp-')), 'Hall.PNG');
        writeFileSync(file, png(600, 400));
        const attached = await call('attach_source', { path: file });
        expect(attached.body).toMatchObject({
            underlay: { src: 'source.png', scale: 0.05, position: [0, 20], size: [600, 400] },
        });
    });

    it('downloads the Source image from a URL without keeping the URL', async () => {
        const bytes = png(600, 400);
        const { call } = await connect({
            download: {
                fetch: async () => ({
                    status: 200,
                    headers: { get: () => null },
                    body: new Blob([bytes.slice().buffer]).stream(),
                }),
                lookup: async () => ['93.184.215.14'],
            },
        });
        await call('create_draft', { name: 'Hall A', kind: 'exhibition' });
        await call('calibrate', { p1: [0, 0], p2: [100, 0], distance: 10, size: [300, 200] });
        const url = 'https://www.figma.com/api/mcp/asset/secret-token.png';
        const attached = await call('attach_source', { url });
        expect(attached.body).toMatchObject({ underlay: { src: 'source.png', scale: 0.05 } });
        const doc = await call('get_document');
        expect(JSON.stringify(doc.body)).not.toContain('secret-token');
        expect(doc.body).toHaveProperty(['meta', 'import', 'source'], {
            kind: 'image',
            ref: 'source.png',
        });
    });

    it('explains why a Source image cannot be attached', async () => {
        const { call } = await connect();
        await call('create_draft', { name: 'Hall A', kind: 'exhibition' });
        const dir = mkdtempSync(join(tmpdir(), 'areaform-mcp-'));
        const notCalibrated = await call('attach_source', { path: join(dir, 'missing.png') });
        expect(notCalibrated.isError).toBe(true);

        await call('calibrate', { p1: [0, 0], p2: [10, 0], distance: 1, size: [300, 200] });
        const missing = await call('attach_source', { path: join(dir, 'missing.png') });
        expect(missing).toMatchObject({
            isError: true,
            body: { error: expect.stringContaining('Cannot read') },
        });

        const text = join(dir, 'notes.png');
        writeFileSync(text, 'not an image');
        const notImage = await call('attach_source', { path: text });
        expect(notImage).toMatchObject({
            isError: true,
            body: { error: expect.stringContaining('not a PNG') },
        });
    });

    it('flags an Element for review', async () => {
        const { call } = await connect();
        await call('create_draft', { name: 'Hall A', kind: 'exhibition' });
        const flagged = await call('flag', { elementId: 'nothing', reason: 'Check it' });
        expect(flagged).toMatchObject({
            isError: true,
            body: { error: 'No Level or Element has the id nothing' },
        });
        const doc = (await call('get_document')).body as { levels: { id: string }[] };
        const levelId = doc.levels[0]!.id;
        const outline = { ref: { kind: 'level', id: levelId }, reason: 'Outline guessed' };
        // Only what this call added, and how many there are: not the whole list each time.
        expect(await call('flag', { elementId: levelId, reason: 'Outline guessed' })).toEqual({
            isError: false,
            body: { added: [outline], total: 1 },
        });
        expect(
            (await call('flag', { elementId: levelId, reason: 'Outline guessed' })).body,
        ).toEqual({ added: [], total: 1 });
        const many = await call('flag', {
            flags: [
                { elementId: levelId, reason: 'Scale read from a ruler' },
                { elementId: levelId, reason: 'North wall faint', sourceRef: '12:4' },
            ],
        });
        expect(many.body).toEqual({
            added: [
                { ref: { kind: 'level', id: levelId }, reason: 'Scale read from a ruler' },
                {
                    ref: { kind: 'level', id: levelId },
                    reason: 'North wall faint',
                    sourceRef: '12:4',
                },
            ],
            total: 3,
        });
        const neither = await call('flag', {});
        expect(neither.isError).toBe(true);
        const oneBad = await call('flag', {
            flags: [
                { elementId: levelId, reason: 'Fine' },
                { elementId: 'nothing', reason: 'Not there' },
            ],
        });
        expect(oneBad).toMatchObject({
            isError: true,
            body: { error: expect.stringContaining('nothing') },
        });
        expect(
            ((await call('get_document')).body.meta as { import: { flags: unknown[] } }).import
                .flags,
        ).toHaveLength(3);
    });

    it('clears flags the person has answered', async () => {
        const { call } = await connect();
        await call('create_draft', { name: 'Hall A', kind: 'exhibition' });
        const doc = (await call('get_document')).body as { levels: { id: string }[] };
        const levelId = doc.levels[0]!.id;
        await call('flag', {
            flags: [
                { elementId: levelId, reason: 'Outline guessed' },
                { elementId: levelId, reason: 'Scale read from a ruler' },
            ],
        });
        const one = await call('flag', {
            done: [{ elementId: levelId, reason: 'Outline guessed' }],
        });
        expect(one).toEqual({
            isError: false,
            body: {
                added: [],
                cleared: [{ ref: { kind: 'level', id: levelId }, reason: 'Outline guessed' }],
                total: 1,
            },
        });
        // One with no flag refuses the whole call.
        const unknown = await call('flag', {
            done: [{ elementId: levelId }, { elementId: 'nothing' }],
        });
        expect(unknown).toMatchObject({ isError: true, body: { error: 'nothing has no flag' } });
        const both = await call('flag', {
            elementId: levelId,
            reason: 'New',
            done: [{ elementId: levelId }],
        });
        expect(both.isError).toBe(true);
        expect((await call('flag', { done: [{ elementId: levelId }] })).body).toMatchObject({
            cleared: [{ reason: 'Scale read from a ruler' }],
            total: 0,
        });
    });

    it('returns a part of the Document on request: a Level, some parts, or a summary', async () => {
        const { call } = await connect();
        const created = await call('create_draft', { name: 'HQ', kind: 'office' });
        const ground = (created.body as { document: { levels: { id: string }[] } }).document
            .levels[0]!.id;
        await call('apply_commands', {
            commands: [
                { type: 'level.add', id: 'p1', name: 'P1 Parking', at: 'bottom' },
                {
                    type: 'zone.add',
                    levelId: ground,
                    zone: {
                        id: 'room',
                        label: 'Room 1',
                        category: 'meeting-room',
                        shape: {
                            outer: [
                                [0, 0],
                                [4, 0],
                                [4, 3],
                                [0, 3],
                            ],
                        },
                    },
                },
                {
                    type: 'object.add',
                    levelId: ground,
                    object: { id: 'd1', type: 'desk-1.6m', position: [2, 1.5], rotation: 0 },
                },
            ],
        });
        type Doc = { name: string; levels: Record<string, unknown>[] };

        const whole = (await call('get_document')).body as Doc;
        expect(whole.levels).toHaveLength(2);
        expect(Object.keys(whole.levels.find((l) => l.id === ground)!)).toEqual(
            expect.arrayContaining([
                'outline',
                'walls',
                'wallNodes',
                'openings',
                'zones',
                'objects',
            ]),
        );

        const one = (await call('get_document', { levelId: 'p1' })).body as Doc;
        expect(one.name).toBe('HQ');
        expect(one.levels.map((l) => l.id)).toEqual(['p1']);

        const zonesOnly = (await call('get_document', { levelId: ground, include: ['zones'] }))
            .body as Doc;
        const level = zonesOnly.levels[0]!;
        expect(level).toMatchObject({ id: ground, zones: [{ id: 'room' }] });
        for (const part of ['outline', 'walls', 'wallNodes', 'openings', 'objects'])
            expect(level).not.toHaveProperty(part);

        const summary = (await call('get_document', { summary: true })).body as Doc;
        expect(summary.levels.find((l) => l.id === ground)).toEqual({
            id: ground,
            name: expect.any(String),
            ordinal: expect.any(Number),
            counts: { walls: 0, openings: 0, zones: 1, obstacles: 0, objects: 1, viewpoints: 0 },
            zones: [{ id: 'room', label: 'Room 1', category: 'meeting-room' }],
        });

        const none = await call('get_document', { levelId: 'nope' });
        expect(none).toMatchObject({
            isError: true,
            body: { error: expect.stringContaining('nope') },
        });
    });

    it('renders a PNG preview over the Source and saves the Draft folder', async () => {
        const { client, call } = await connect();
        await call('create_draft', { name: 'Hall A', kind: 'exhibition', size: [30, 20] });
        await call('calibrate', { p1: [0, 0], p2: [100, 0], distance: 10, size: [300, 200] });
        const dir = mkdtempSync(join(tmpdir(), 'areaform-mcp-'));
        const shot = join(dir, 'shot.png');
        const svg =
            '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#c33"/></svg>';
        writeFileSync(shot, new Resvg(svg).render().asPng());
        await call('attach_source', { path: shot });

        const result = (await client.callTool({
            name: 'render_preview',
            arguments: { width: 400 },
        })) as CallToolResult;
        const [image, info] = result.content;
        expect(image).toMatchObject({ type: 'image', mimeType: 'image/png' });
        const bytes = Buffer.from(image?.type === 'image' ? image.data : '', 'base64');
        expect(bytes.subarray(1, 4).toString()).toBe('PNG');
        expect(info?.type === 'text' && JSON.parse(info.text)).toMatchObject({
            sourceDrawn: true,
            objectsDrawn: 0,
        });

        const out = join(dir, 'draft');
        const saved = await call('save_document', { dir: out });
        expect(saved.body).toMatchObject({ plan: join(out, 'plan.json'), scale: 0.1, flags: [] });
        expect(existsSync(join(out, 'source.png'))).toBe(true);

        rmSync(shot);
        expect((await call('render_preview')).body).toEqual({
            error: `The Source image ${shot} is gone; attach it again`,
        });
    });

    it('renders another Level by its id, with its Stops and without the Source', async () => {
        const { client, call } = await connect();
        const created = await call('create_draft', { name: 'Office', kind: 'office' });
        const ground = (created.body as { document: { levels: { id: string }[] } }).document
            .levels[0]!.id;
        await call('calibrate', { p1: [0, 0], p2: [100, 0], distance: 10, size: [100, 100] });
        const dir = mkdtempSync(join(tmpdir(), 'areaform-mcp-'));
        const shot = join(dir, 'shot.png');
        const svg =
            '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#c33"/></svg>';
        writeFileSync(shot, new Resvg(svg).render().asPng());
        await call('attach_source', { path: shot });
        const square = {
            outer: [
                [4, 4],
                [6, 4],
                [6, 6],
                [4, 6],
            ],
        };
        await call('apply_commands', {
            commands: [
                { type: 'level.add', id: 'p1', name: 'P1 Parking', at: 'bottom' },
                {
                    type: 'connection.add',
                    connection: {
                        id: 'stair-a',
                        kind: 'stairs',
                        name: 'Stair A',
                        bidirectional: true,
                        stops: [
                            { levelId: ground, shape: square },
                            { levelId: 'p1', shape: square },
                        ],
                    },
                },
            ],
        });
        const preview = async (args: Record<string, unknown>) => {
            const result = (await client.callTool({
                name: 'render_preview',
                arguments: { width: 300, ...args },
            })) as CallToolResult;
            const info = result.content.find((c) => c.type === 'text');
            return {
                image: result.content.some((c) => c.type === 'image'),
                info: JSON.parse(info?.type === 'text' ? info.text : '{}') as unknown,
            };
        };

        expect(await preview({})).toMatchObject({
            image: true,
            info: { level: { id: ground, name: 'Level 1' }, sourceDrawn: true },
        });
        expect(await preview({ levelId: 'p1' })).toMatchObject({
            image: true,
            info: { level: { id: 'p1', name: 'P1 Parking' }, sourceDrawn: false },
        });
        expect((await call('render_preview', { levelId: 'b9' })).body).toEqual({
            error: `No Level "b9" in the Draft; its Levels are ${ground} (Level 1), p1 (P1 Parking)`,
        });
        rmSync(dir, { recursive: true });
    });

    it("updates the Zones of a saved plan from the person's records", async () => {
        const { call } = await connect();
        const created = await call('create_draft', { name: 'Hall A', kind: 'exhibition' });
        const levelId = (created.body as { document: { levels: { id: string }[] } }).document
            .levels[0]!.id;
        const booth = (id: string, label: string, x: number) => ({
            type: 'zone.add',
            levelId,
            zone: {
                id,
                label,
                category: 'booth',
                shape: {
                    outer: [
                        [x, 1],
                        [x + 2, 1],
                        [x + 2, 3],
                        [x, 3],
                    ],
                },
            },
        });
        await call('apply_commands', { commands: [booth('b1', 'A1', 1), booth('b2', 'A2', 4)] });
        const dir = join(mkdtempSync(join(tmpdir(), 'areaform-mcp-')), 'hall-a');
        await call('save_document', { dir });

        const { call: later } = await connect();
        const opened = await later('open_document', { path: dir });
        expect(opened.body).toMatchObject({ plan: join(dir, 'plan.json'), repairs: [] });
        const matched = await later('match_zones', {
            rows: [
                { stand: 'a-1', id: 101, company: 'Acme' },
                { stand: 'C7', id: 102 },
            ],
            key: 'stand',
            by: 'label',
            set: { 'data.externalId': 'id', 'data.exhibitor': 'company' },
        });
        expect(matched.body).toMatchObject({
            counts: { rows: 2, zones: 2, matched: 1, updates: 1 },
            unmatchedRows: [{ row: 1, key: 'C7' }],
            unmatchedZones: [{ zoneId: 'b2', label: 'A2' }],
        });
        const { commands } = matched.body as { commands: unknown[] };
        expect((await later('apply_commands', { commands })).isError).toBe(false);
        await later('save_document', { dir, overwrite: true });

        const reopened = await later('open_document', { path: dir });
        expect(reopened.body).toHaveProperty(['document', 'levels', 0, 'zones', 0, 'data'], {
            externalId: 101,
            exhibitor: 'Acme',
        });
    });

    it('rejects a Zone field match_zones cannot match on', async () => {
        const { call } = await connect();
        await call('create_draft', { name: 'Hall A', kind: 'exhibition' });
        const result = await call('match_zones', {
            rows: [{ stand: 'A1' }],
            key: 'stand',
            by: 'shape',
        }).catch((error: Error) => ({ isError: true, body: { error: error.message } }));
        expect(result.isError).toBe(true);
    });

    describe('figma_extract', () => {
        const hall = readFileSync(
            new URL('../eval/hall-a.figma-nodes.json', import.meta.url),
            'utf8',
        );
        const figma: Fetch = async () => ({
            ok: true,
            status: 200,
            arrayBuffer: async () => new ArrayBuffer(0),
            json: async () => JSON.parse(hall),
        });
        const url = 'https://www.figma.com/design/P5TiBrbI4CMKdtxwnixTZv/Hall?node-id=1-2';

        it('calibrates from the Dimension layer and proposes Commands, applying nothing', async () => {
            const { call } = await connect({ figmaToken: 't', fetch: figma });
            await call('create_draft', { name: 'Hall A', kind: 'exhibition' });
            const extracted = await call('figma_extract', { url });
            expect(extracted.isError).toBe(false);
            expect(extracted.body).toMatchObject({
                scale: 0.05,
                calibratedFrom: 'the Dimension layer (60 m)',
                counts: { outline: 1, walls: 4, openings: 6, zones: 61, obstacles: 6 },
                skipped: [{ name: 'Fire lane', reason: 'its name matches no convention' }],
            });
            const doc = (await call('get_document')).body as { levels: { zones: unknown[] }[] };
            expect(doc.levels[0]!.zones).toEqual([]);

            const commands = (extracted.body as { commands: unknown[] }).commands;
            const applied = await call('apply_commands', { commands });
            expect(applied.body).toMatchObject({ ok: true, applied: commands.length });
            const after = (await call('get_document')).body;
            expect(after).toHaveProperty(['meta', 'import', 'sourceRefs', 'fig-1-8'], '1:8');
        });

        it('reads the frame in points when the Draft is calibrated on a @2x screenshot', async () => {
            const byDimension = await connect({ figmaToken: 't', fetch: figma });
            await byDimension.call('create_draft', { name: 'Hall A', kind: 'exhibition' });
            const expected = (await byDimension.call('figma_extract', { url })).body;

            const { call } = await connect({ figmaToken: 't', fetch: figma });
            await call('create_draft', { name: 'Hall A', kind: 'exhibition' });
            await call('calibrate', {
                p1: [0, 0],
                p2: [2400, 0],
                distance: 60,
                size: [2640, 1840],
            });
            const extracted = await call('figma_extract', { url });
            expect(extracted.body).toMatchObject({ scale: 0.05 });
            expect(extracted.body).not.toHaveProperty('calibratedFrom');
            // The same Commands, but for each Draft's own Level.
            const withoutLevel = (body: Record<string, unknown>) =>
                (body['commands'] as Record<string, unknown>[]).map((c) => ({
                    ...c,
                    levelId: 'L',
                }));
            expect(withoutLevel(extracted.body)).toEqual(withoutLevel(expected));

            await call('calibrate', {
                p1: [0, 0],
                p2: [2400, 0],
                distance: 60,
                size: [2640, 2640],
            });
            expect((await call('figma_extract', { url })).body).toMatchObject({
                error: expect.stringContaining('aspect ratio'),
            });
        });

        it('explains what is missing', async () => {
            const noToken = await connect({ fetch: figma, figmaToken: '' });
            await noToken.call('create_draft', { name: 'Hall A', kind: 'exhibition' });
            expect((await noToken.call('figma_extract', { url })).body).toMatchObject({
                error: expect.stringContaining('FIGMA_TOKEN is not set'),
            });

            const { call } = await connect({ figmaToken: 't', fetch: figma });
            await call('create_draft', { name: 'Hall A', kind: 'exhibition' });
            expect(
                (await call('figma_extract', { url: 'https://www.figma.com/design/K/Hall' })).body,
            ).toMatchObject({
                error: expect.stringContaining('node-id'),
            });

            const refusing: Fetch = async () => ({
                ok: false,
                status: 404,
                arrayBuffer: async () => new ArrayBuffer(0),
                json: async () => ({ err: 'Not found' }),
            });
            const refused = await connect({ figmaToken: 't', fetch: refusing });
            await refused.call('create_draft', { name: 'Hall A', kind: 'exhibition' });
            expect((await refused.call('figma_extract', { url })).body).toEqual({
                error: 'Could not read the frame: Figma answered 404: Not found',
            });
        });
    });

    describe('furnish_zone', () => {
        async function withRoom() {
            const { client, call } = await connect();
            const { body } = await call('create_draft', { name: 'HQ', kind: 'office' });
            const levelId = (body.document as { levels: { id: string }[] }).levels[0]!.id;
            await call('apply_commands', {
                commands: [
                    {
                        type: 'zone.add',
                        levelId,
                        zone: {
                            id: 'room',
                            category: 'meeting-room',
                            shape: {
                                outer: [
                                    [0, 0],
                                    [8, 0],
                                    [8, 6],
                                    [0, 6],
                                ],
                            },
                        },
                    },
                ],
            });
            return { client, call, levelId };
        }

        it('furnishes a Zone by its Category, in one step, with nothing a Problem', async () => {
            const { client, call, levelId } = await withRoom();
            const dry = await call('furnish_zone', { levelId, zoneId: 'room', dryRun: true });
            expect(dry.body).toEqual({
                rule: 'meeting-room',
                adds: { 'table-meeting-2.4m': 1, 'chair-office': 14 },
                replaces: [],
            });
            const done = await call('furnish_zone', { levelId, zoneId: 'room' });
            expect(done.isError).toBe(false);
            const diagnostics = done.body.diagnostics as { code: string }[];
            expect(diagnostics.filter((d) => d.code.startsWith('object'))).toEqual([]);
            const { body } = await call('get_document');
            const level = (body as { levels: { objects?: unknown[] }[] }).levels[0]!;
            expect(level.objects).toHaveLength(15);
            const preview = (await client.callTool({
                name: 'render_preview',
                arguments: { width: 300 },
            })) as CallToolResult;
            const info = preview.content.find((c) => c.type === 'text');
            expect(JSON.parse(info?.type === 'text' ? info.text : '{}')).toMatchObject({
                objectsDrawn: 15,
            });
        });

        it('asks the person how to seat a small open space, and seats it as they chose', async () => {
            const { call } = await connect();
            const { body } = await call('create_draft', { name: 'SIR', kind: 'office' });
            const levelId = (body.document as { levels: { id: string }[] }).levels[0]!.id;
            const ring = [
                [0, 0],
                [6.5, 0],
                [6.5, 4],
                [0, 4],
            ];
            await call('apply_commands', {
                commands: [
                    { type: 'level.setOutline', levelId, outline: { outer: ring } },
                    { type: 'walls.fromOutline', levelId, thickness: 0.1 },
                    {
                        type: 'zone.add',
                        levelId,
                        zone: { id: 'open', category: 'open-space', shape: { outer: ring } },
                    },
                ],
            });
            const groups = await call('furnish_zone', { levelId, zoneId: 'open', dryRun: true });
            expect(groups.body.adds).toMatchObject({ 'desk-1.6m': 2 });
            expect(groups.body.ask).toContain('which seat 6');
            expect(groups.body.ask).toContain("desks: 'pairs'");
            const pairs = await call('furnish_zone', {
                levelId,
                zoneId: 'open',
                desks: 'pairs',
                dryRun: true,
            });
            expect(pairs.body.adds).toMatchObject({ 'desk-1.6m': 6 });
            expect(pairs.body).not.toHaveProperty('ask');
        });

        it('furnishes several Zones in one call, skipping those it cannot, as one step', async () => {
            const { call, levelId } = await withRoom();
            const zone = (id: string, category: string, x: number) => ({
                type: 'zone.add',
                levelId,
                zone: {
                    id,
                    category,
                    shape: {
                        outer: [
                            [x, 10],
                            [x + 8, 10],
                            [x + 8, 16],
                            [x, 16],
                        ],
                    },
                },
            });
            await call('apply_commands', {
                commands: [
                    {
                        type: 'level.setOutline',
                        levelId,
                        outline: {
                            outer: [
                                [0, 0],
                                [20, 0],
                                [20, 20],
                                [0, 20],
                            ],
                        },
                    },
                    zone('room2', 'meeting-room', 0),
                    zone('wc', 'wc', 10),
                ],
            });
            await call('furnish_zone', { levelId, zoneId: 'room' });

            const dry = await call('furnish_zone', {
                levelId,
                zoneIds: ['room2', 'wc', 'nope', 'room'],
                dryRun: true,
            });
            expect(dry.body).toEqual({
                furnished: [
                    {
                        zoneId: 'room2',
                        rule: 'meeting-room',
                        adds: { 'table-meeting-2.4m': 1, 'chair-office': 14 },
                        replaces: 0,
                    },
                ],
                skipped: [
                    { zoneId: 'wc', reason: expect.stringContaining('No Furnish rule') },
                    { zoneId: 'nope', reason: expect.stringContaining('No Zone "nope"') },
                    { zoneId: 'room', reason: expect.stringContaining('already holds 15') },
                ],
            });

            const done = await call('furnish_zone', {
                levelId,
                zoneIds: ['room2', 'wc', 'room'],
                replace: true,
            });
            expect(done.isError).toBe(false);
            expect((done.body.furnished as { zoneId: string }[]).map((f) => f.zoneId)).toEqual([
                'room2',
                'room',
            ]);
            const level = (
                (await call('get_document')).body as { levels: { objects?: unknown[] }[] }
            ).levels[0]!;
            expect(level.objects).toHaveLength(30);

            const nothing = await call('furnish_zone', { levelId, zoneIds: ['wc'] });
            expect(nothing).toMatchObject({ isError: true });
            const both = await call('furnish_zone', { levelId, zoneId: 'room', zoneIds: ['room'] });
            expect(both.isError).toBe(true);
        });

        it('asks before replacing, and refuses a Zone it has no rule for', async () => {
            const { call, levelId } = await withRoom();
            await call('furnish_zone', { levelId, zoneId: 'room' });
            const again = await call('furnish_zone', { levelId, zoneId: 'room', variant: 1 });
            expect(again.isError).toBe(true);
            expect(again.body.error).toContain('Ask the person');
            const replaced = await call('furnish_zone', { levelId, zoneId: 'room', replace: true });
            expect((replaced.body.replaces as string[]).length).toBe(15);

            await call('apply_commands', {
                commands: [
                    { type: 'zone.update', levelId, zoneId: 'room', changes: { category: 'wc' } },
                ],
            });
            const wc = await call('furnish_zone', { levelId, zoneId: 'room' });
            expect(wc.body.error).toContain('No Furnish rule for category "wc"');
            const side = await call('furnish_zone', { levelId, zoneId: 'nope' });
            expect(side.isError).toBe(true);
        });
    });

    describe('frame_viewpoint', () => {
        async function withBooth() {
            const { call } = await connect();
            const { body } = await call('create_draft', { name: 'Hall', kind: 'exhibition' });
            const levelId = (body.document as { levels: { id: string }[] }).levels[0]!.id;
            await call('apply_commands', {
                commands: [
                    {
                        type: 'zone.add',
                        levelId,
                        zone: {
                            id: 'booth',
                            shape: {
                                outer: [
                                    [2, 2],
                                    [6, 2],
                                    [6, 5],
                                    [2, 5],
                                ],
                            },
                        },
                    },
                ],
            });
            return { call, levelId };
        }

        it('frames Zones from the angles asked and returns the Command that adds the Viewpoint', async () => {
            const { call, levelId } = await withBooth();

            const { isError, body } = await call('frame_viewpoint', {
                levelId,
                zoneIds: ['booth'],
                bearing: 0,
                tilt: 0,
                name: 'Booth',
            });

            expect(isError).toBe(false);
            const viewpoint = body.viewpoint as { target: number[]; distance: number };
            // Straight down, it looks at the booth's middle, from as close as fits it.
            expect(viewpoint).toMatchObject({
                name: 'Booth',
                target: [4, 3.5],
                bearing: 0,
                tilt: 0,
            });
            expect(viewpoint.distance).toBeGreaterThan(3);
            expect(viewpoint.distance).toBeLessThan(20);
            expect(body.command).toEqual({ type: 'viewpoint.add', levelId, viewpoint });

            // Nothing changes until it is applied; then the plan has it.
            await call('apply_commands', { commands: [body.command] });
            const { body: doc } = await call('get_document');
            expect(
                (doc as { levels: { viewpoints?: unknown[] }[] }).levels[0]!.viewpoints,
            ).toHaveLength(1);
        });

        it('frames a point with the room around it, further for a wider radius', async () => {
            const { call, levelId } = await withBooth();
            const distance = async (radius: number) =>
                (
                    (
                        await call('frame_viewpoint', {
                            levelId,
                            point: [10, 10],
                            radius,
                            bearing: 90,
                            tilt: 45,
                        })
                    ).body.viewpoint as { distance: number }
                ).distance;

            expect(await distance(10)).toBeGreaterThan((await distance(2)) * 1.5);
        });

        it('says what is wrong: an unknown Zone, nothing to look at, a tilt out of range', async () => {
            const { call, levelId } = await withBooth();

            for (const [args, says] of [
                [{ zoneIds: ['nope'], tilt: 30 }, 'no Zone nope'],
                [{ tilt: 30 }, 'zoneIds or a point'],
                [{ zoneIds: ['booth'], tilt: 88 }, 'from 0 to 87'],
            ] as const) {
                const { isError, body } = await call('frame_viewpoint', {
                    levelId,
                    bearing: 0,
                    ...args,
                });
                expect(isError).toBe(true);
                expect(body.error).toContain(says);
            }
        });
    });
});
