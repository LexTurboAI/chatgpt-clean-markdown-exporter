'use strict';
/*
 * Synthetic conversations modelled on the ChatGPT /backend-api/conversation/<id>
 * JSON structure (mapping + parent links + current_node). No real user data.
 */

const PUA = { start: '', sep: '', end: '' };
const cite = (...ids) => PUA.start + 'cite' + PUA.sep + ids.join(PUA.sep) + PUA.end;

function msg(role, content, extra = {}) {
    return Object.assign({
        author: { role },
        content,
        recipient: 'all',
        metadata: {},
    }, extra);
}
const text = (role, s, extra) => msg(role, { content_type: 'text', parts: [s] }, extra);
const mm = (role, parts, extra) => msg(role, { content_type: 'multimodal_text', parts }, extra);
const img = (id = 'file-abc') => ({
    content_type: 'image_asset_pointer',
    asset_pointer: 'file-service://' + id,
    size_bytes: 123456, width: 1024, height: 768,
});

function conversation(title, messages) {
    const mapping = { root: { id: 'root', message: null, parent: null, children: [] } };
    let parent = 'root';
    messages.forEach((m, i) => {
        const id = 'n' + i;
        mapping[id] = { id, message: m, parent, children: [] };
        mapping[parent].children.push(id);
        parent = id;
    });
    return { title, mapping, current_node: parent };
}

const RICH_MARKDOWN = [
    '## Heading level 2',
    '',
    'Paragraph with **bold**, _italic_ and a [link](https://example.com/a?b=c).',
    '',
    '- item one',
    '- item two',
    '  1. nested ordered',
    '',
    '| Col A | Col B |',
    '|-------|-------|',
    '| 1     | 2     |',
    '',
    'Inline math $E = mc^2$ and block math:',
    '',
    '$$',
    '\\int_0^1 x^2 \\, dx = \\frac{1}{3}',
    '$$',
    '',
    '```python',
    'def f(x):',
    '    # ![not an image](sandbox:/mnt/data/x.png) inside code must stay',
    '    return x * 2',
    '```',
    '',
    '> quoted text',
].join('\n');

const LONG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg' + 'A'.repeat(200);

const fixtures = {
    noImages: conversation('No images', [
        text('system', '', { metadata: { is_visually_hidden_from_conversation: true } }),
        text('user', 'Show me some rich Markdown.'),
        text('assistant', RICH_MARKDOWN),
        text('user', 'Thanks!'),
        text('assistant', 'You are welcome.'),
    ]),

    userUploads: conversation('User uploads', [
        mm('user', [img('one'), 'What is in this picture?']),
        text('assistant', 'It shows a cat.'),
        mm('user', [img('two')]), // image only, no text
        text('assistant', 'Another cat.'),
        mm('user', ['Text BEFORE the image.', img('three'), 'Text AFTER the image.']),
        text('assistant', 'Noted.'),
        mm('user', [img('a'), img('b'), '', 'Two images, one question.']),
    ]),

    generatedImages: conversation('Generated images', [
        text('user', 'Draw a lighthouse.'),
        // assistant -> image tool call (recipient is not "all")
        msg('assistant', { content_type: 'code', text: '{"prompt":"a lighthouse"}' }, { recipient: 'dalle.text2im' }),
        // tool returns the image (plus internal instruction text)
        mm('tool', [img('gen1'), 'DALL-E displayed 1 images. The images are already plainly visible, so don\'t repeat the descriptions in detail.'], { author: { role: 'tool', name: 'dalle.text2im' } }),
        text('assistant', 'Here is your lighthouse at dusk.'),
        text('user', 'Now plot a sine wave.'),
        msg('assistant', { content_type: 'code', text: 'plt.plot(x, np.sin(x))' }, { recipient: 'python' }),
        msg('tool', { content_type: 'execution_output', text: '<<ImageDisplayed>>' }, {
            author: { role: 'tool', name: 'python' },
            metadata: { aggregate_result: { messages: [{ message_type: 'image', image_url: 'file-service://plot' }] } },
        }),
        text('assistant', 'The plot shows one period.\n\n![Sine wave](sandbox:/mnt/data/sine.png)\n\nDownload the [CSV](sandbox:/mnt/data/sine.csv).'),
    ]),

    emptyBlocks: conversation('Empty blocks', [
        text('user', 'Paste test.'),
        text('assistant', [
            'Line before.',
            '',
            '![chart](sandbox:/mnt/data/chart.png)',
            '',
            'Line after.',
            '',
            'Inline ![x](data:image/png;base64,' + LONG_B64 + ') image here.',
            '',
            '<img src="data:image/png;base64,' + LONG_B64 + '" alt="b64">',
            '',
            'End.',
        ].join('\n')),
    ]),

    discussesMarkers: conversation('Discusses markers', [
        text('user', 'My old export contains "[IMAGE REMOVED: user-upload]" and [IMAGE REMOVED: generated-image]. How do I remove them?'),
        text('assistant', 'Use a regex such as `\\[IMAGE REMOVED: [^\\]]+\\]`:\n\n```js\ntext.replace(/\\[IMAGE REMOVED: [^\\]]+\\]/g, "");\nconst tiny = "![dot](data:image/png;base64,' + LONG_B64 + ')";\n```\n\nThe literal [MEDIA REMOVED: unsupported] is also possible.'),
    ]),

    citations: conversation('Citations', [
        text('user', 'Latest news?'),
        text('assistant', 'The bridge reopened' + cite('turn0search0') + '. Officials confirmed it' + cite('turn0search1', 'turn0search2') + '.\n' +
            PUA.start + 'i' + PUA.sep + 'turn0image0' + PUA.sep + 'turn0image1' + PUA.end +
            'Visit ' + PUA.start + 'entity' + PUA.sep + '["restaurant","Cafe Lumiere","Paris"]' + PUA.end + ' nearby' + cite('turn0search9') + '.', {
            metadata: {
                content_references: [
                    { matched_text: cite('turn0search0'), type: 'grouped_webpages', alt: '([City News](https://news.example/bridge))', items: [{ title: 'Bridge reopens', url: 'https://news.example/bridge' }] },
                    { matched_text: cite('turn0search1', 'turn0search2'), type: 'grouped_webpages', items: [{ title: 'Gov [press]', url: 'https://gov.example/p' }, { title: 'Wire', url: 'https://wire.example/w' }] },
                    { matched_text: PUA.start + 'i' + PUA.sep + 'turn0image0' + PUA.sep + 'turn0image1' + PUA.end, type: 'image_group', images: [] },
                    { matched_text: ' ', type: 'sources_footnote', sources: [] },
                    { matched_text: 'bridge', type: 'bogus', alt: 'MUST NOT REPLACE PLAIN WORDS' },
                ],
            },
        }),
    ]),

    canvas: conversation('Canvas', [
        text('user', 'Write a short essay in canvas.'),
        msg('assistant', { content_type: 'code', text: JSON.stringify({ name: 'Essay', type: 'document', content: '# Essay\n\nCanvas body text.' }) }, { recipient: 'canmore.create_textdoc' }),
        msg('tool', { content_type: 'text', parts: ['Successfully created text document'] }, { author: { role: 'tool', name: 'canmore.create_textdoc' } }),
        text('assistant', 'I wrote the essay in the canvas.'),
        msg('assistant', { content_type: 'code', text: JSON.stringify({ name: 'script', type: 'code/python', content: 'print("hi")' }) }, { recipient: 'canmore.create_textdoc' }),
        msg('assistant', { content_type: 'code', text: JSON.stringify({ updates: [{ pattern: '.*', multiple: false, replacement: '# Essay v2\n\nRewritten.' }] }) }, { recipient: 'canmore.update_textdoc' }),
    ]),

    unsupported: conversation('Unsupported types', [
        msg('user', { content_type: 'user_editable_context', user_profile: 'x', user_instructions: 'y' }),
        text('user', 'Hello.'),
        msg('assistant', { content_type: 'model_editable_context', model_set_context: 'memo' }),
        mm('user', [{ content_type: 'audio_transcription', text: 'spoken words here' }, { content_type: 'audio_asset_pointer' }]),
        mm('user', [{ content_type: 'some_future_part' }, 'Text with a future part.']),
        text('assistant', 'Reply.'),
    ]),
};

function longConversation(turns) {
    const msgs = [];
    for (let i = 0; i < turns; i++) {
        msgs.push(i % 50 === 0 ? mm('user', [img('l' + i), 'Question ' + i]) : text('user', 'Question ' + i));
        msgs.push(text('assistant', 'Answer ' + i + '\n\n```\ncode ' + i + '\n```\n\n| a | b |\n|---|---|\n| ' + i + ' | x |'));
    }
    return conversation('Very long', msgs);
}

module.exports = { fixtures, longConversation, conversation, text, mm, img };
