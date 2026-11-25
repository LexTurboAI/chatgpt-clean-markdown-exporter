'use strict';
/*
 * Unit / regression tests for ChatGPT Clean Markdown Exporter 2.0.
 * Run: node tests/run-tests.js   (Node 18+, no dependencies)
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const V1_FILE = path.join(ROOT, 'ChatGPT-Clean-Markdown-Exporter.user.js');
const V2_FILE = path.join(ROOT, 'ChatGPT-Clean-Markdown-Exporter-v2.0.user.js');

const v2 = require(V2_FILE);
const { fixtures, longConversation } = require('./fixtures');
const CLEAN = (c) => v2.conversationToMarkdown(c, v2.MODE.CLEAN);
const ARCHIVE = (c) => v2.conversationToMarkdown(c, v2.MODE.ARCHIVE);

// Load the untouched 0.1.0 script in a sandbox to compare behaviour.
function loadV1() {
    const src = fs.readFileSync(V1_FILE, 'utf8').replace(
        '// ----------------------------------------------------------- main flow',
        '__export.conversationToMarkdown = conversationToMarkdown;\n');
    const el = () => ({ style: {}, addEventListener() {}, remove() {} });
    const ctx = {
        __export: {},
        location: { origin: 'https://chatgpt.com', pathname: '/' },
        document: { getElementById: () => null, createElement: el, body: { appendChild() {} }, documentElement: {} },
        MutationObserver: class { observe() {} },
        console,
    };
    vm.runInNewContext(src, ctx);
    return ctx.__export.conversationToMarkdown;
}
const v1 = loadV1();

const results = [];
function test(name, fn) {
    try { fn(); results.push([true, name]); }
    catch (e) { results.push([false, name, e]); }
}
const TECH_MARKERS = ['[IMAGE REMOVED', '[MEDIA REMOVED', '[Unsupported content', '[audio]', '#### Tool output:'];
function assertNoTechMarkers(md) {
    for (const m of TECH_MARKERS) assert.ok(!md.includes(m), 'unexpected marker: ' + m);
    assert.ok(!/[-]/.test(md), 'private-use citation chars left');
    assert.ok(!/base64,/.test(md), 'base64 left');
    assert.ok(!/\n\s*\n\s*\n/.test(md), 'empty block (2+ blank lines) left');
}

// ------------------------------------------------------------------ tests

test('no images: rich Markdown preserved byte-for-byte, same as 0.1.0', () => {
    const md = CLEAN(fixtures.noImages);
    assert.strictEqual(md, v1(fixtures.noImages));
    assert.ok(md.includes(require('./fixtures').fixtures.noImages.mapping.n2.message.content.parts[0]));
    assert.ok(md.startsWith('# No images\n\n#### You:\nShow me some rich Markdown.\n\n---\n\n#### ChatGPT:\n## Heading level 2'));
    assert.ok(md.includes('![not an image](sandbox:/mnt/data/x.png) inside code must stay'));
    assertNoTechMarkers(md);
});

test('user uploads: no markers, text kept, image-only message dropped', () => {
    const md = CLEAN(fixtures.userUploads);
    assertNoTechMarkers(md);
    assert.ok(md.includes('#### You:\nWhat is in this picture?'));
    assert.ok(md.includes('#### You:\nText BEFORE the image.\n\nText AFTER the image.'));
    assert.ok(md.includes('#### You:\nTwo images, one question.'));
    // image-only user message produces no block: assistant answers follow each other
    assert.ok(md.includes('It shows a cat.\n\n---\n\n#### ChatGPT:\nAnother cat.'));
    // order kept
    const order = ['What is in this picture?', 'It shows a cat.', 'Another cat.', 'Text BEFORE', 'Noted.', 'Two images'];
    let pos = -1;
    for (const s of order) { const p = md.indexOf(s); assert.ok(p > pos, 'order: ' + s); pos = p; }
});

test('user uploads ARCHIVE: identical to 0.1.0 (placeholders kept)', () => {
    assert.strictEqual(ARCHIVE(fixtures.userUploads), v1(fixtures.userUploads));
    assert.ok(ARCHIVE(fixtures.userUploads).includes('[IMAGE REMOVED: user-upload]'));
});

test('generated images: tool blocks and sandbox image links removed, links kept', () => {
    const md = CLEAN(fixtures.generatedImages);
    assertNoTechMarkers(md);
    assert.ok(!md.includes('DALL-E displayed'));
    assert.ok(!md.includes('sine.png'));
    assert.ok(md.includes('Here is your lighthouse at dusk.'));
    assert.ok(md.includes('The plot shows one period.\n\nDownload the [CSV](sandbox:/mnt/data/sine.csv).'));
    const blocks = md.split('\n\n---\n\n');
    assert.strictEqual(blocks.length, 4);
});

test('generated images ARCHIVE: same as 0.1.0 except the fixed DALL-E label', () => {
    const md = ARCHIVE(fixtures.generatedImages);
    const old = v1(fixtures.generatedImages);
    assert.ok(old.includes('#### Tool output:\n[IMAGE REMOVED: user-upload]'), 'sanity: 0.1.0 mislabels DALL-E images');
    assert.strictEqual(md, old.replace('#### Tool output:\n[IMAGE REMOVED: user-upload]', '#### Tool output:\n[IMAGE REMOVED: generated-image]'));
    assert.strictEqual(md.split('[IMAGE REMOVED: generated-image]').length - 1, 2);
});

test('empty blocks: removed image lines leave no blank-line gaps; Base64 gone', () => {
    const md = CLEAN(fixtures.emptyBlocks);
    assertNoTechMarkers(md);
    assert.ok(md.includes('Line before.\n\nLine after.\n\nInline  image here.\n\nEnd.'));
});

test('empty blocks ARCHIVE: Base64 replaced by marker, never emitted', () => {
    const md = ARCHIVE(fixtures.emptyBlocks);
    assert.ok(!/base64,/.test(md));
    assert.ok(md.includes('[IMAGE REMOVED: embedded-base64]'));
});

test('user discussing IMAGE REMOVED markers: text kept verbatim', () => {
    const md = CLEAN(fixtures.discussesMarkers);
    assert.strictEqual(md, v1(fixtures.discussesMarkers));
    assert.ok(md.includes('"[IMAGE REMOVED: user-upload]" and [IMAGE REMOVED: generated-image]'));
    assert.ok(md.includes('The literal [MEDIA REMOVED: unsupported] is also possible.'));
    assert.ok(md.includes('const tiny = "![dot](data:image/png;base64,'), 'code block content must stay');
});

test('citations: tokens become links, image groups dropped, entities keep names', () => {
    const md = CLEAN(fixtures.citations);
    assertNoTechMarkers(md);
    assert.ok(md.includes('The bridge reopened ([City News](https://news.example/bridge)).'));
    assert.ok(md.includes('Officials confirmed it ([Gov \\[press\\]](https://gov.example/p), [Wire](https://wire.example/w)).'));
    assert.ok(md.includes('Visit Cafe Lumiere nearby.'));
    assert.ok(!md.includes('MUST NOT REPLACE'), 'plain words must never be replaced');
});

test('canvas documents are exported (0.1.0 dropped them)', () => {
    const md = CLEAN(fixtures.canvas);
    assertNoTechMarkers(md);
    assert.ok(md.includes('#### ChatGPT:\n**Essay**\n\n# Essay\n\nCanvas body text.'));
    assert.ok(md.includes('**script**\n\n```python\nprint("hi")\n```'));
    assert.ok(md.includes('# Essay v2\n\nRewritten.'));
    assert.ok(!md.includes('Successfully created'));
    assert.ok(!v1(fixtures.canvas).includes('Canvas body text.'), 'sanity: 0.1.0 lost canvas text');
});

test('unsupported types: no technical markers in CLEAN, transcript text kept', () => {
    const md = CLEAN(fixtures.unsupported);
    assertNoTechMarkers(md);
    assert.ok(md.includes('#### You:\nspoken words here'));
    assert.ok(md.includes('#### You:\nText with a future part.'));
    assert.ok(!md.includes('memo'));
    assert.ok(ARCHIVE(fixtures.unsupported).includes('[Unsupported content: user_editable_context]'));
});

test('very long conversation (20 000 messages): complete, ordered, fast', () => {
    const conv = longConversation(10000);
    const t0 = Date.now();
    const md = CLEAN(conv);
    const ms = Date.now() - t0;
    assertNoTechMarkers(md);
    assert.strictEqual((md.match(/^#### You:$/gm) || []).length, 10000);
    assert.strictEqual((md.match(/^#### ChatGPT:$/gm) || []).length, 10000);
    assert.ok(md.indexOf('Question 9999') > md.indexOf('Answer 9998'));
    const t1 = Date.now(); v1(conv); const msV1 = Date.now() - t1;
    console.log(`    long: v2 ${ms} ms, v1 ${msV1} ms, ${(md.length / 1e6).toFixed(2)} MB`);
    assert.ok(ms < 5000, 'too slow: ' + ms + ' ms');
});

test('branches: only the current_node path is exported', () => {
    const conv = JSON.parse(JSON.stringify(fixtures.noImages));
    conv.mapping.alt = { id: 'alt', parent: 'n1', children: [], message: { author: { role: 'assistant' }, recipient: 'all', metadata: {}, content: { content_type: 'text', parts: ['ABANDONED BRANCH'] } } };
    conv.mapping.n1.children.push('alt');
    assert.ok(!CLEAN(conv).includes('ABANDONED BRANCH'));
});

// ------------------------------------------- side-by-side installation

function meta(file) {
    const src = fs.readFileSync(file, 'utf8');
    const block = src.match(/\/\/ ==UserScript==([\s\S]*?)\/\/ ==\/UserScript==/)[1];
    const out = {};
    for (const line of block.split('\n')) {
        const m = line.match(/^\/\/\s+@(\S+)\s+(.*)$/);
        if (m) (out[m[1]] = out[m[1]] || []).push(m[2].trim());
    }
    return { out, src };
}

test('metadata: 2.0 has its own identity and update channel', () => {
    const a = meta(V1_FILE).out, b = meta(V2_FILE).out;
    assert.strictEqual(b.version[0], '2.0.0');
    assert.notStrictEqual(a.name[0], b.name[0]);
    assert.notStrictEqual(a.namespace[0], b.namespace[0]);
    assert.ok(!a.updateURL && !a.downloadURL, '0.1.0 has no update URL (cannot be overwritten by an update)');
    assert.ok(b.updateURL[0].endsWith('/ChatGPT-Clean-Markdown-Exporter-v2.0.user.js'));
    assert.strictEqual(b.downloadURL[0], b.updateURL[0]);
    assert.deepStrictEqual(a.match, b.match);
});

test('static check (port of tests/static_check.ps1) for 2.0', () => {
    const { src } = meta(V2_FILE);
    for (const req of ['@name         ChatGPT Clean Markdown Exporter 2.0', '@version      2.0.0',
        '@match        https://chatgpt.com/*', '@match        https://chat.openai.com/*', 'GM_registerMenuCommand',
        "BUTTON_ID = 'pmt-clean-md-btn-v2'"]) {
        assert.ok(src.includes(req), 'missing: ' + req);
    }
    for (const bad of ['@require', 'html2canvas', 'JSZip', 'data:image/', 'readAsDataURL', 'sediment://', 'eval(', 'innerHTML']) {
        assert.ok(!src.includes(bad), 'forbidden: ' + bad);
    }
});

test('0.1.0 file is byte-identical to tag v0.1.0', () => {
    const { execSync } = require('child_process');
    let tagged;
    try { tagged = execSync('git show v0.1.0:ChatGPT-Clean-Markdown-Exporter.user.js', { cwd: ROOT }); }
    catch (e) { console.log('    (tag v0.1.0 not available locally - skipped)'); return; }
    assert.ok(tagged.equals(fs.readFileSync(V1_FILE)));
});

// ------------------------------------------------------------------ report

let failed = 0;
for (const [ok, name, err] of results) {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
    if (!ok) { failed++; console.log('      ' + String(err && err.stack || err).split('\n').slice(0, 4).join('\n      ')); }
}
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
