'use strict';
/*
 * Browser smoke test: both userscripts (0.1.0 and 2.0) injected into the same
 * page, on a mocked https://chatgpt.com/c/<id> (no network, no real account).
 * Checks: both buttons coexist, each downloads its own file, CLEAN/ARCHIVE
 * output equals the Node results, the 2.0 menu commands work.
 *
 * Run: node tests/browser-test.js   (needs the `playwright` package + Chromium)
 * This simulates a userscript manager; it does not run Tampermonkey itself.
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { chromium, devices } = require('playwright');

const ROOT = path.join(__dirname, '..');
const V1 = fs.readFileSync(path.join(ROOT, 'ChatGPT-Clean-Markdown-Exporter.user.js'), 'utf8');
const V2 = fs.readFileSync(path.join(ROOT, 'ChatGPT-Clean-Markdown-Exporter-v2.0.user.js'), 'utf8');
const v2 = require(path.join(ROOT, 'ChatGPT-Clean-Markdown-Exporter-v2.0.user.js'));
const { fixtures, conversation } = require('./fixtures');

const all = Object.values(fixtures).flatMap(c => Object.values(c.mapping).filter(n => n.message).map(n => n.message));
const CONV = conversation('Browser test: mixed', all);

async function readDownload(dl) {
    const p = await dl.path();
    return { name: dl.suggestedFilename(), text: fs.readFileSync(p, 'utf8') };
}

async function run(label, contextOptions) {
    const browser = await chromium.launch();
    const context = await browser.newContext(Object.assign({ acceptDownloads: true }, contextOptions));
    await context.route('https://chatgpt.com/**', (route) => {
        const url = new URL(route.request().url());
        if (url.pathname === '/api/auth/session') return route.fulfill({ json: { accessToken: 'test-token' } });
        if (url.pathname === '/backend-api/conversation/test-id') {
            const auth = route.request().headers()['authorization'];
            if (auth !== 'Bearer test-token') return route.fulfill({ status: 401, body: 'no auth' });
            return route.fulfill({ json: CONV });
        }
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body><div id="root">chat</div></body></html>' });
    });
    const page = await context.newPage();
    page.on('dialog', d => { console.log('    dialog:', d.message()); d.dismiss(); });
    page.on('pageerror', e => { throw e; });
    // Minimal userscript-manager shim: GM_registerMenuCommand records commands.
    await page.addInitScript(() => {
        window.__menu = {};
        window.GM_registerMenuCommand = (name, fn) => { window.__menu[name] = fn; };
    });
    await page.goto('https://chatgpt.com/c/test-id');
    await page.addScriptTag({ content: V1 });
    await page.addScriptTag({ content: V2 });

    // Simulate SPA re-render: React replaces page content; buttons must survive.
    await page.evaluate(() => { document.getElementById('root').innerHTML = '<main>re-rendered</main>'; });
    await page.waitForTimeout(100);

    assert.strictEqual(await page.locator('#pmt-clean-md-btn').count(), 1, 'v1 button');
    assert.strictEqual(await page.locator('#pmt-clean-md-btn-v2').count(), 1, 'v2 button');
    const b1 = await page.locator('#pmt-clean-md-btn').boundingBox();
    const b2 = await page.locator('#pmt-clean-md-btn-v2').boundingBox();
    assert.ok(b1.y - (b2.y + b2.height) >= 4, 'buttons must not overlap');
    assert.strictEqual(await page.locator('#pmt-clean-md-btn-v2').textContent(), 'MD2');

    const menu = await page.evaluate(() => Object.keys(window.__menu));
    assert.deepStrictEqual(menu.sort(), ['Export Archive Markdown with image markers (2.0)', 'Export Clean Markdown', 'Export Clean Markdown (2.0)'].sort());

    // v2 button -> CLEAN
    let [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#pmt-clean-md-btn-v2').click()]);
    const clean = await readDownload(dl);
    assert.ok(/^ChatGPT-CLEAN-Browser test mixed-\d{4}-\d\d-\d\d\.md$/.test(clean.name), clean.name);
    assert.strictEqual(clean.text, v2.conversationToMarkdown(CONV, 'clean'));
    // Only the occurrence the user typed in the "discusses markers" message may remain.
    const count = (t) => t.split('[IMAGE REMOVED: generated-image]').length - 1;
    assert.strictEqual(count(clean.text), 1);
    assert.ok(!clean.text.includes('DALL-E displayed'));

    // v1 button -> unchanged 0.1.0 behaviour
    [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#pmt-clean-md-btn').click()]);
    const old = await readDownload(dl);
    assert.strictEqual(count(old.text), 2, 'v1 still emits its placeholders (1 generated + 1 typed)');
    assert.ok(old.text.includes('[IMAGE REMOVED: user-upload]'));

    // v2 menu -> ARCHIVE (wait for MD2 to leave busy state first)
    await page.waitForTimeout(50);
    [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => window.__menu['Export Archive Markdown with image markers (2.0)']())]);
    const arch = await readDownload(dl);
    assert.ok(arch.name.startsWith('ChatGPT-ARCHIVE-'), arch.name);
    assert.strictEqual(arch.text, v2.conversationToMarkdown(CONV, 'archive'));

    await browser.close();
    console.log(`PASS  browser (${label}): v1+v2 side by side, CLEAN ${clean.text.length} B, ARCHIVE ${arch.text.length} B, v1 ${old.text.length} B`);
}

(async () => {
    await run('Chromium desktop', {});
    await run('Chromium, Pixel 7 emulation', devices['Pixel 7']);
})().catch((e) => { console.error('FAIL  browser:', e); process.exit(1); });
