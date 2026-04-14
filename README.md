# DevNotes

A lightweight markdown notes app that runs entirely in the browser. No server, no build step — just open `index.html`.

## Features

- **Split-pane view** — editor on the left, live rendered preview on the right
- **Markdown support** via [marked.js](https://marked.js.org/) (GFM + line-breaks)
- **Auto-save** to `localStorage` as you type (debounced 500 ms)
- **Note search** — filters by title and content in real time
- **Auto-derived titles** — taken from the first `#` heading or first line
- **Delete notes** with a confirmation prompt
- **Keyboard shortcut** — `Ctrl+N` / `Cmd+N` creates a new note
- **Dark dev-tool theme** — monospace editor, syntax-aware preview styles

## Usage

```
open index.html
```

Or serve locally with any static file server:

```bash
npx serve .
# or
python3 -m http.server 8080
```

## Data storage

All notes are stored in `localStorage` under the key `devnotes_v1` as a JSON array:

```json
[
  {
    "id": "uuid",
    "title": "Note title",
    "content": "Raw markdown string",
    "updatedAt": "2026-04-14T10:00:00.000Z"
  }
]
```

## Tech stack

- Vanilla HTML / CSS / JavaScript — zero dependencies, zero build tools
- [marked.js](https://cdn.jsdelivr.net/npm/marked/marked.min.js) loaded from jsDelivr CDN
