# ChatGPT Clean Markdown Exporter

Lightweight Tampermonkey/Violentmonkey userscript for exporting a single ChatGPT conversation as clean, text-first Markdown.

No embedded Base64 images. No `data:image` blobs. No `sediment://` image downloads. No heavy inline media.

Part of the broader LexTurboAI workflow, but published as a standalone tool.

## Versions

| Version | File | Install | Default output |
|---|---|---|---|
| **2.0.0 — Clean Export Edition** (recommended) | `ChatGPT-Clean-Markdown-Exporter-v2.0.user.js` | [Install 2.0](https://github.com/LexTurboAI/chatgpt-clean-markdown-exporter/raw/main/ChatGPT-Clean-Markdown-Exporter-v2.0.user.js) | conversation text only, no image markers |
| 0.1.0 (original) | `ChatGPT-Clean-Markdown-Exporter.user.js` | [Install 0.1.0](https://github.com/LexTurboAI/chatgpt-clean-markdown-exporter/raw/main/ChatGPT-Clean-Markdown-Exporter.user.js) | text + `[IMAGE REMOVED: ...]` placeholders |

Both versions are independent scripts: they can be installed at the same time
and an update of one never replaces the other. All releases: [GitHub Releases](https://github.com/LexTurboAI/chatgpt-clean-markdown-exporter/releases).

### What changed in 2.0

- **CLEAN mode (default, `MD2` button):** no `[IMAGE REMOVED: ...]`,
  `[MEDIA REMOVED: ...]`, `[Unsupported content: ...]` or `[audio]` markers,
  no Base64, no `sandbox:` image links, no empty blocks left after removed
  images. Messages that contained only an image disappear completely.
- **ARCHIVE mode (menu command only):** the 0.1.0 style with image placeholders.
- Web-search citation tokens become Markdown source links instead of garbage characters.
- Canvas documents are exported (0.1.0 lost them).
- Text you typed yourself is never removed, even if it looks like a marker
  (e.g. when you discuss `[IMAGE REMOVED: user-upload]`). Code blocks are never altered.

Details: [CHANGELOG.md](CHANGELOG.md), test report: [docs/TEST_REPORT.pl.md](docs/TEST_REPORT.pl.md).

## Why this exists

Long ChatGPT conversations can become difficult to export after UI changes, virtualization and media-heavy messages. Some exporters preserve images by embedding Base64 blobs directly inside Markdown. That can turn a mostly text conversation into a huge file that is hard to open on mobile, hard to process in Markdown editors and inconvenient for LLM-based knowledge workflows.

This userscript takes the opposite approach:

- keep the conversation text;
- keep a simple Markdown structure;
- replace user uploads and generated images with explicit placeholders;
- avoid external dependencies;
- work in field mode, including mobile Firefox + Tampermonkey on Android.

## Features

The list below describes 0.1.0. Version 2.0 keeps all of it, but by default
does not write image placeholders (see "What changed in 2.0").

- Exports the currently opened ChatGPT conversation to Markdown.
- Adds a floating `MD` button on the ChatGPT page.
- Adds a Tampermonkey menu command: `Export Clean Markdown`.
- Uses simple conversation headers:

```markdown
#### You:
#### ChatGPT:
```

- Replaces uploaded images with:

```markdown
[IMAGE REMOVED: user-upload]
```

- Replaces generated images/tool images with:

```markdown
[IMAGE REMOVED: generated-image]
```

- Does not fetch image assets.
- Does not embed Base64.
- Does not use `html2canvas`.
- Does not use `JSZip`.
- Does not include external `@require` dependencies.

## Installation

1. Install Tampermonkey or Violentmonkey (desktop Chrome/Edge/Brave/Firefox,
   or Firefox for Android).
2. Click [Install 2.0](https://github.com/LexTurboAI/chatgpt-clean-markdown-exporter/raw/main/ChatGPT-Clean-Markdown-Exporter-v2.0.user.js)
   (or [Install 0.1.0](https://github.com/LexTurboAI/chatgpt-clean-markdown-exporter/raw/main/ChatGPT-Clean-Markdown-Exporter.user.js)).
   The userscript manager opens its install screen; confirm.
3. Open a specific ChatGPT conversation (URL contains `/c/`).
4. Version 2.0: click the green `MD2` button for a CLEAN export, or open the
   userscript manager menu and pick `Export Clean Markdown (2.0)` /
   `Export Archive Markdown with image markers (2.0)`.
   Version 0.1.0: click the blue `MD` button or `Export Clean Markdown`.

If both versions are installed, both buttons are shown (`MD2` above `MD`).
To keep only 2.0, disable or remove "ChatGPT Clean Markdown Exporter" (0.1.0)
in the userscript manager.

## Output

The script downloads a file named like:

```text
ChatGPT-CLEAN-Conversation title-2026-07-05.md
ChatGPT-ARCHIVE-Conversation title-2026-07-05.md   (2.0 archive mode)
```

The resulting Markdown is designed for:

- NotebookLM;
- Obsidian;
- Markor;
- Typora;
- Claude;
- Gemini;
- ChatGPT;
- other LLM and knowledge-base workflows.

## Safety model

The script is intentionally conservative:

- it does not send your conversation to any third-party service;
- it does not load external JavaScript dependencies;
- it only uses the active ChatGPT session to read the currently opened conversation;
- it downloads a local `.md` file through the browser;
- it removes heavy inline media instead of preserving it.

## Known limitations

- ChatGPT internal APIs and page structure may change.
- The script focuses on one opened conversation, not bulk export.
- It intentionally does not preserve images.
- 0.1.0 and 2.0 ARCHIVE: some unusual message types are represented as placeholders.
- 2.0: partial Canvas edits (pattern-based updates) cannot be reconstructed
  without the earlier document; only created documents and full rewrites are exported.
- 2.0: legacy citation marks of the form `【12†source】` from old conversations
  are kept as they are unless ChatGPT provides a link for them.

## Related tool

If you already have bloated Markdown exports containing Base64 images, use Blob Exorcist from Phoenix Markdown Toolkit.

Clean Markdown Exporter prevents the problem at export time.
Blob Exorcist cleans files that are already bloated.

## Motto

> Ex chao Markdownico ordinem feci.  
> Facilius. Simplicius. Melius.

## License

MIT License.