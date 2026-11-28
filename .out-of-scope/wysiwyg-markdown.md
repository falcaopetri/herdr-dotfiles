# WYSIWYG markdown editing

Not doing true WYSIWYG editing (Orca-style, Tiptap) of Markdown in Herdr.

## Why this is out of scope

A Herdr mod draws with gpui-kit: no webview, no HTML or contenteditable, no rich-text input element (see `.scratch/herdr-backlog/research/wysiwyg-orca.md`). WYSIWYG would need to be rebuilt from scratch in JS elements, which is far more than the value. What we do instead: a source editor on one side and a live rendered preview on the other (ticket 09, with `file-editor` and herdr-md as candidates). Reopen if Herdr gains a webview or a rich-text element.

## Prior requests

- 2026-11-27 · ticket 21
