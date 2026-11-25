// ==UserScript==
// @name         ChatGPT Clean Markdown Exporter 2.0
// @name:pl      ChatGPT Czysty Eksporter Markdown 2.0
// @namespace    https://github.com/LexTurboAI/chatgpt-clean-markdown-exporter/v2
// @version      2.0.0
// @description  Export a single ChatGPT conversation as clean Markdown: conversation text only, no images, no image placeholders, no Base64. Clean Export Edition.
// @description:pl Eksport pojedynczej rozmowy ChatGPT do czystego Markdown: tylko tresc rozmowy, bez obrazow, bez znacznikow po obrazach, bez Base64. Clean Export Edition.
// @author       Lex Turbo / lexturboai
// @license      MIT
// @homepageURL  https://github.com/LexTurboAI/chatgpt-clean-markdown-exporter
// @supportURL   https://github.com/LexTurboAI/chatgpt-clean-markdown-exporter/issues
// @downloadURL  https://raw.githubusercontent.com/LexTurboAI/chatgpt-clean-markdown-exporter/main/ChatGPT-Clean-Markdown-Exporter-v2.0.user.js
// @updateURL    https://raw.githubusercontent.com/LexTurboAI/chatgpt-clean-markdown-exporter/main/ChatGPT-Clean-Markdown-Exporter-v2.0.user.js
// @match        https://chatgpt.com/*
// @match        https://chat.openai.com/*
// @run-at       document-idle
// @grant        GM_registerMenuCommand
// @noframes
// ==/UserScript==

/*
 * ChatGPT Clean Markdown Exporter 2.0 - Clean Export Edition
 *
 * Two export modes:
 *  - CLEAN (default, MD2 button + menu): conversation text only. Images are
 *    dropped silently - no "[IMAGE REMOVED: ...]" markers, no empty blocks,
 *    no Base64, no sandbox:/ image links, no citation token garbage.
 *  - ARCHIVE (menu only): the 0.1.0 behaviour - image positions are marked
 *    with "[IMAGE REMOVED: ...]" placeholders.
 *
 * Can be installed side by side with 0.1.0: different @name/@namespace,
 * different button id, different update URL.
 *
 * Still: NEVER fetches, embeds or converts images. Zero dependencies.
 * Based on the public conversation JSON structure used by
 * pionxzh/chatgpt-exporter (MIT), reimplemented as a minimal standalone script.
 */

(function () {
    'use strict';

    const MODE = { CLEAN: 'clean', ARCHIVE: 'archive' };

    // ARCHIVE mode only. CLEAN mode never emits any of these.
    const PLACEHOLDER = {
        userUpload: '[IMAGE REMOVED: user-upload]',
        generated: '[IMAGE REMOVED: generated-image]',
        embedded: '[IMAGE REMOVED: embedded-base64]',
        unknownMedia: '[MEDIA REMOVED: unsupported]',
    };

    // Image residue inside message text. Applied outside fenced code blocks
    // only, so code that discusses data URIs or image syntax is untouched.
    // Base64 payload must be >= 64 chars: short hand-written examples survive.
    const RE_DATA_IMG_MD = /!\[[^\]\n]*\]\(\s*data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]{64,}\s*\)/gi;
    const RE_DATA_IMG_HTML = /<img\b[^>]*\bsrc\s*=\s*["']data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]{64,}["'][^>]*>/gi;
    // Markdown images pointing to ChatGPT-internal storage (unreachable outside ChatGPT).
    const RE_INTERNAL_IMG_MD = /!\[[^\]\n]*\]\(\s*(?:sandbox:|sediment:|file-service:|attachment:)[^)\s]*\s*\)/gi;
    // ChatGPT citation / entity tokens use Unicode private-use characters.
    const RE_PUA_TOKEN = /([a-z_]+)([^]*)/gi;
    const RE_PUA_ANY = /[-]/g;
    const RE_TECH_TOKEN = /[-]|【[^【】]*†[^【】]*】/;

    // ---------------------------------------------------------------- utils

    function sanitizeFileName(name) {
        return (name || 'ChatGPT Conversation')
            .replace(/[\\/:*?"<>|\n\r]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 100);
    }

    function dateStamp() {
        const d = new Date();
        const p = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    }

    function downloadTextFile(fileName, text) {
        const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
    }

    // ------------------------------------------------------------- API auth

    async function getSession() {
        const res = await fetch(`${location.origin}/api/auth/session`);
        if (!res.ok) throw new Error(`Session request failed: ${res.status}`);
        return res.json();
    }

    async function apiFetch(path, accessToken) {
        const res = await fetch(`${location.origin}${path}`, {
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'X-Authorization': `Bearer ${accessToken}`,
            },
        });
        if (!res.ok) throw new Error(`API request failed: ${res.status} ${res.statusText}`);
        return res.json();
    }

    function getChatIdFromUrl() {
        const m = location.pathname.match(/\/c\/([a-z0-9-]+)/i);
        return m ? m[1] : null;
    }

    // ------------------------------------------------- conversation walking

    function walkConversation(conversation) {
        // Walk from current_node up through parents, then reverse.
        const mapping = conversation.mapping || {};
        let nodeId = conversation.current_node
            || Object.values(mapping).find(n => !n.children || n.children.length === 0)?.id;
        const nodes = [];
        const seen = new Set();
        while (nodeId && !seen.has(nodeId)) {
            seen.add(nodeId);
            const node = mapping[nodeId];
            if (!node) break;
            nodes.push(node);
            nodeId = node.parent;
        }
        return nodes.reverse();
    }

    // Canvas documents are written by the assistant to a tool
    // (recipient "canmore.*"), so the generic recipient filter would drop them.
    function isCanvasWrite(message) {
        return !!(message && message.author && message.author.role === 'assistant'
            && typeof message.recipient === 'string'
            && /^canmore\.(create_textdoc|update_textdoc)$/.test(message.recipient));
    }

    function shouldSkip(message, mode) {
        if (!message || !message.content) return true;
        if (isCanvasWrite(message)) return false;
        if (message.recipient && message.recipient !== 'all') return true;
        const ct = message.content.content_type;
        if (ct === 'thoughts' || ct === 'reasoning_recap') return true;
        if (message.metadata && message.metadata.is_visually_hidden_from_conversation) return true;
        if (message.author && message.author.role === 'tool') {
            // Tool output is kept only in ARCHIVE mode, and only to mark the
            // position of generated images. CLEAN mode drops it entirely.
            if (mode !== MODE.ARCHIVE) return true;
            const hasExecImages = ct === 'execution_output'
                && message.metadata
                && message.metadata.aggregate_result
                && Array.isArray(message.metadata.aggregate_result.messages)
                && message.metadata.aggregate_result.messages.some(m => m.message_type === 'image');
            const hasMmImages = ct === 'multimodal_text'
                && Array.isArray(message.content.parts)
                && message.content.parts.some(p => typeof p === 'object' && p && p.content_type === 'image_asset_pointer');
            if (!hasExecImages && !hasMmImages) return true;
        }
        return false;
    }

    function canvasContent(message) {
        let data;
        try { data = JSON.parse(message.content.text || ''); }
        catch (e) { return ''; }
        if (!data || typeof data !== 'object') return '';
        let body = '';
        if (typeof data.content === 'string') {
            body = data.content;
        }
        else if (Array.isArray(data.updates)) {
            // Only full rewrites are reproducible without the previous document.
            const full = data.updates.filter(u => u && typeof u.replacement === 'string'
                && (u.pattern === '.*' || u.pattern === '^.*$' || u.pattern === '(?s).*'));
            body = full.map(u => u.replacement).join('\n\n');
        }
        if (!body.trim()) return '';
        const type = typeof data.type === 'string' ? data.type : 'document';
        if (type.indexOf('code/') === 0) {
            const lang = type.slice(5).replace(/[^a-z0-9+#-]/gi, '');
            const fence = body.indexOf('```') !== -1 ? '~~~~' : '```';
            body = fence + lang + '\n' + body + '\n' + fence;
        }
        const name = typeof data.name === 'string' && data.name.trim() ? data.name.trim() : '';
        return name ? `**${name}**\n\n${body}` : body;
    }

    function transformContent(message, mode) {
        const clean = mode !== MODE.ARCHIVE;
        const content = message.content;
        const metadata = message.metadata || {};
        if (isCanvasWrite(message)) return canvasContent(message);
        switch (content.content_type) {
            case 'text':
                return (content.parts || []).join('\n');
            case 'code':
                return 'Code:\n```\n' + (content.text || '') + '\n```';
            case 'execution_output': {
                const msgs = metadata.aggregate_result && metadata.aggregate_result.messages;
                if (Array.isArray(msgs) && msgs.some(m => m.message_type === 'image')) {
                    if (clean) return '';
                    return msgs
                        .filter(m => m.message_type === 'image')
                        .map(() => PLACEHOLDER.generated)
                        .join('\n');
                }
                return 'Result:\n```\n' + (content.text || '') + '\n```';
            }
            case 'tether_quote':
                return '> ' + (content.title || content.text || '');
            case 'tether_browsing_display': {
                const list = metadata._cite_metadata && metadata._cite_metadata.metadata_list;
                if (Array.isArray(list) && list.length > 0) {
                    return list.map(x => `> [${x.title}](${x.url})`).join('\n');
                }
                return '';
            }
            case 'multimodal_text': {
                const parts = (content.parts || []).map((part) => {
                    if (typeof part === 'string') return part;
                    if (!part || typeof part !== 'object') return null;
                    if (part.content_type === 'image_asset_pointer') {
                        if (clean) return null;
                        // Images inside tool messages come from image generation (0.1.0 mislabelled them).
                        return message.author && message.author.role === 'tool' ? PLACEHOLDER.generated : PLACEHOLDER.userUpload;
                    }
                    if (part.content_type === 'audio_transcription') return clean ? (part.text || '') : `[audio] ${part.text || ''}`;
                    if (part.content_type === 'audio_asset_pointer') return null;
                    if (part.content_type === 'real_time_user_audio_video_asset_pointer') return null;
                    if (clean) return typeof part.text === 'string' ? part.text : null;
                    return PLACEHOLDER.unknownMedia;
                }).filter(x => x !== null);
                if (!clean) return parts.join('\n');
                // Separate parts are separate blocks; join as paragraphs so text
                // before and after a removed image does not merge into one line.
                return parts.filter(x => x.trim()).join('\n\n');
            }
            default: {
                if (!clean) return `[Unsupported content: ${content.content_type}]`;
                // Keep any plain text an unknown content type carries; drop the rest.
                if (Array.isArray(content.parts)) {
                    return content.parts.filter(p => typeof p === 'string' && p.trim()).join('\n\n');
                }
                return typeof content.text === 'string' ? content.text : '';
            }
        }
    }

    // ------------------------------------------------------ text cleanup

    function escapeLinkText(s) {
        return String(s).replace(/[[\]]/g, '\\$&');
    }

    function referenceReplacement(ref) {
        const type = String(ref.type || '');
        if (/image/i.test(type)) return '';
        if (typeof ref.alt === 'string' && ref.alt.trim()) {
            return /^\(/.test(ref.alt) ? ' ' + ref.alt : ref.alt;
        }
        const items = Array.isArray(ref.items) ? ref.items : [];
        const links = items
            .filter(it => it && typeof it.url === 'string' && it.url)
            .map(it => `[${escapeLinkText(it.title || it.url)}](${it.url})`);
        if (links.length) return ' (' + links.join(', ') + ')';
        if (typeof ref.url === 'string' && ref.url) {
            return ` ([${escapeLinkText(ref.title || ref.url)}](${ref.url}))`;
        }
        return null; // leave for the generic token cleanup
    }

    // Replace citation tokens with Markdown links from metadata.content_references.
    // Only tokens that are clearly technical (private-use chars or the legacy
    // 【n†source】 form) are touched; ordinary words never are.
    function resolveContentReferences(text, metadata) {
        const refs = metadata && Array.isArray(metadata.content_references) ? metadata.content_references : [];
        const sorted = refs
            .filter(r => r && typeof r.matched_text === 'string' && RE_TECH_TOKEN.test(r.matched_text))
            .sort((a, b) => b.matched_text.length - a.matched_text.length);
        for (const ref of sorted) {
            if (text.indexOf(ref.matched_text) === -1) continue;
            const repl = referenceReplacement(ref);
            if (repl === null) continue;
            text = text.split(ref.matched_text).join(repl);
        }
        return text;
    }

    // Remove leftover private-use citation tokens. Entity tokens carry a
    // visible name (e.g. a place or person) - keep that name.
    function stripPrivateUseTokens(text) {
        return text
            .replace(RE_PUA_TOKEN, (m, kind, payload) => {
                if (kind.toLowerCase() === 'entity') {
                    try {
                        const arr = JSON.parse(payload);
                        if (Array.isArray(arr) && typeof arr[1] === 'string') return arr[1];
                    } catch (e) { /* fall through */ }
                }
                return '';
            })
            .replace(RE_PUA_ANY, '');
    }

    // Line-based, fence-aware removal of image residue from message text.
    function stripImageResidue(text, mode) {
        const clean = mode !== MODE.ARCHIVE;
        const lines = text.split('\n');
        const out = [];
        let fence = null;
        let afterRemoval = false;
        for (const line of lines) {
            const f = line.match(/^\s*(`{3,}|~{3,})/);
            if (fence) {
                out.push(line);
                if (f && f[1][0] === fence[0] && f[1].length >= fence.length
                    && !line.trim().slice(f[1].length).trim()) fence = null;
                continue;
            }
            if (f) {
                fence = f[1];
                out.push(line);
                afterRemoval = false;
                continue;
            }
            let l = line
                .replace(RE_DATA_IMG_MD, clean ? '' : PLACEHOLDER.embedded)
                .replace(RE_DATA_IMG_HTML, clean ? '' : PLACEHOLDER.embedded);
            if (clean) l = l.replace(RE_INTERNAL_IMG_MD, '');
            if (l !== line && !l.trim()) {
                // The whole line was an image: drop it (no empty block left).
                afterRemoval = true;
                continue;
            }
            if (!l.trim()) {
                // Collapse a blank line that would double up after a removed image.
                if (afterRemoval && (out.length === 0 || !out[out.length - 1].trim())) continue;
            }
            else {
                afterRemoval = false;
            }
            out.push(l);
        }
        return out.join('\n');
    }

    function cleanBody(text, message, mode) {
        let t = resolveContentReferences(text, message.metadata);
        if (message.author && message.author.role !== 'user') t = stripPrivateUseTokens(t);
        return stripImageResidue(t, mode);
    }

    function authorLabel(message) {
        const role = message.author && message.author.role;
        if (role === 'user') return '#### You:';
        if (role === 'assistant') return '#### ChatGPT:';
        if (role === 'tool') return '#### Tool output:';
        return `#### ${role || 'Unknown'}:`;
    }

    function conversationToMarkdown(conversation, mode) {
        mode = mode === MODE.ARCHIVE ? MODE.ARCHIVE : MODE.CLEAN;
        const title = conversation.title || 'ChatGPT Conversation';
        const nodes = walkConversation(conversation);
        const blocks = [];

        for (const node of nodes) {
            const message = node.message;
            if (shouldSkip(message, mode)) continue;
            const body = cleanBody(transformContent(message, mode), message, mode).trim();
            if (!body) continue;
            blocks.push(`${authorLabel(message)}\n${body}`);
        }

        const header = `# ${title}\n`;
        return header + '\n' + blocks.join('\n\n---\n\n') + '\n';
    }

    // Test hook (Node only). Userscript managers do not define `module`.
    if (typeof module === 'object' && module && module.exports) {
        module.exports = { conversationToMarkdown, MODE };
    }
    if (typeof document === 'undefined') return;

    // ----------------------------------------------------------- main flow

    let busy = false;

    async function exportMarkdown(mode) {
        if (busy) return;
        busy = true;
        setButtonState('...');
        try {
            const chatId = getChatIdFromUrl();
            if (!chatId) {
                alert('Open a specific conversation first (URL should contain /c/...).');
                return;
            }
            const session = await getSession();
            const accessToken = session && session.accessToken;
            if (!accessToken) {
                alert('No access token. Are you logged in?');
                return;
            }
            const conversation = await apiFetch(`/backend-api/conversation/${chatId}`, accessToken);
            const markdown = conversationToMarkdown(conversation, mode);
            const prefix = mode === MODE.ARCHIVE ? 'ChatGPT-ARCHIVE-' : 'ChatGPT-CLEAN-';
            const fileName = `${prefix}${sanitizeFileName(conversation.title)}-${dateStamp()}.md`;
            downloadTextFile(fileName, markdown);
            setButtonState('OK');
        }
        catch (err) {
            console.error('[Clean Exporter 2.0]', err);
            alert('Export failed: ' + err.message);
            setButtonState('ERR');
        }
        finally {
            busy = false;
            setTimeout(() => setButtonState('MD2'), 3000);
        }
    }

    const exportClean = () => exportMarkdown(MODE.CLEAN);
    const exportArchive = () => exportMarkdown(MODE.ARCHIVE);

    // ------------------------------------------------------------------ UI

    // Own id and position, so 0.1.0 (id "pmt-clean-md-btn", bottom 90px)
    // and 2.0 can run at the same time without hiding each other.
    const BUTTON_ID = 'pmt-clean-md-btn-v2';
    let buttonEl = null;

    function setButtonState(label) {
        if (buttonEl) buttonEl.textContent = label;
    }

    function injectButton() {
        if (document.getElementById(BUTTON_ID)) return;
        if (!document.body) return;
        const btn = document.createElement('button');
        btn.id = BUTTON_ID;
        btn.type = 'button';
        btn.textContent = 'MD2';
        btn.title = 'Export Clean Markdown 2.0 (conversation text only)';
        Object.assign(btn.style, {
            position: 'fixed',
            bottom: '146px',
            right: '12px',
            zIndex: 99999,
            width: '46px',
            height: '46px',
            borderRadius: '50%',
            border: '1px solid #555',
            background: '#1a7f37',
            color: '#fff',
            fontWeight: 'bold',
            fontSize: '12px',
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,.4)',
        });
        btn.addEventListener('click', exportClean);
        document.body.appendChild(btn);
        buttonEl = btn;
    }

    // Keep the button alive across SPA navigation.
    const observer = new MutationObserver(() => injectButton());
    observer.observe(document.documentElement, { childList: true, subtree: true });
    injectButton();

    if (typeof GM_registerMenuCommand === 'function') {
        GM_registerMenuCommand('Export Clean Markdown (2.0)', exportClean);
        GM_registerMenuCommand('Export Archive Markdown with image markers (2.0)', exportArchive);
    }
})();
