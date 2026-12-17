# QML syntax preview

Adds a `.qml` document renderer to the DeepSeek Harness right-sidebar file preview.

- **Syntax highlighting** — QML keywords, literals, built-in types, object/type names, properties, function signatures, strings, numbers, comments, and punctuation. Colors use DSH's own `--shiki-token-*` palette, so the preview follows the active light or dark theme.
- **Line numbers** — a non-selectable gutter counts source lines; copied text never contains line numbers.
- **Copy button** — copies the loaded source from the preview toolbar.
- **Read-only** — the renderer never writes to the file.
- **Host integration** — registered through the public `documentPreviews` extension point with `extensions: ['qml']`, `priority: 'extension'`, and `loading: 'text-pages'`. DSH keeps its path header, reload button, wrapping toggle, viewer menu, paging, change refresh, and line navigation.
- **Shared preview font size** — the code font reads `--dsh-right-preview-font-size` / `--dsh-right-preview-line-height` when present and otherwise falls back to DSH's code font settings. Install and enable `@local/dsh-right-preview-font` for the shared right-sidebar text preview font control.

## Usage

Open any `.qml` file from the **Files** tab or a file link. The viewer menu selects **QML** by default and still offers **Plain text** as an alternative. Turn the plugin off in Plugins to fall back to the built-in plain-text view.

## Implementation notes

The renderer ships a small QML-aware scanner in `client.js`; it has no dependencies and loads no external resources. It recognizes `//` and `/* … */` comments, quoted and template strings, numeric literals, QML keywords/literals/built-ins, line-start property assignments (`id:`, `width:`, `anchors.centerIn:`, …), function declarations, and object type names followed by `{`. It is a display highlighter, not a QML parser.

Files larger than 500,000 characters render without token coloring (still with line numbers); typical QML files are far smaller. Source line anchors (`data-textpreview-line`) are exposed so DSH's "jump to line" navigation and editing overlays keep working.
