# Changelog

## 2.0.0 - 2026-11-25 — Clean Export Edition

New, separate file: `ChatGPT-Clean-Markdown-Exporter-v2.0.user.js`.
The 0.1.0 script is unchanged and can stay installed next to 2.0.

### Clean export (new default)

- No `[IMAGE REMOVED: user-upload]`, `[IMAGE REMOVED: generated-image]`,
  `[MEDIA REMOVED: unsupported]`, `[Unsupported content: ...]` or `[audio]`
  markers in the default export.
- Image-only messages and image-generation tool output are dropped entirely
  (no empty `#### You:` / `#### Tool output:` blocks).
- Text before and after a removed image stays as separate paragraphs.
- Markdown/HTML images with embedded Base64 (`data:image/...;base64,...`) and
  images pointing to ChatGPT-internal storage (`sandbox:`, `file-service:` ...)
  are removed from message text, without leaving blank-line gaps.
  Fenced code blocks are never touched.
- ChatGPT web-citation tokens (private-use Unicode characters such as
  `citeturn0search0`) are converted to Markdown source links using
  `metadata.content_references`; leftover tokens are removed, entity tokens
  keep their visible name. Only technical tokens are touched, never words.
- Canvas documents (`canmore.create_textdoc`, full rewrites via
  `canmore.update_textdoc`) are now exported; 0.1.0 silently dropped them.
- Unknown content types keep any plain text they carry instead of a marker.

### Archive mode (optional)

- Menu command `Export Archive Markdown with image markers (2.0)`: the 0.1.0
  output with image placeholders, plus the fixes above (links, canvas).
- Images from image generation are now labelled `generated-image`
  (0.1.0 labelled DALL-E images as `user-upload`).
- Embedded Base64 images in text are replaced by `[IMAGE REMOVED: embedded-base64]`.

### Side-by-side installation

- Own `@name` (`ChatGPT Clean Markdown Exporter 2.0`) and `@namespace`, so
  userscript managers treat it as a different script.
- `@updateURL`/`@downloadURL` point only to the 2.0 file.
- Own button (`MD2`, id `pmt-clean-md-btn-v2`, placed above the 0.1.0 `MD`
  button) and own menu command names.

### Tests

- `tests/run-tests.js` (Node, no dependencies) and `tests/browser-test.js`
  (Playwright/Chromium, both scripts on one mocked page). See
  `docs/TEST_REPORT.pl.md`.

## 0.1.0 - 2026-07-08

Initial public release.

- Added standalone Tampermonkey/Violentmonkey userscript.
- Added floating `MD` export button.
- Added menu command: `Export Clean Markdown`.
- Added clean Markdown conversion for ChatGPT conversation JSON.
- Replaced uploaded and generated images with explicit placeholders.
- Avoided Base64/data URI/sediment image embedding.
- Removed external dependencies: no JSZip, no html2canvas, no `@require`.
- Added English and Polish documentation.
- Added static PowerShell safety check.
