window.__ModuleLoader__.load({
  id: '@local/dsh-qml-highlight',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'qmlPreview'
    const RENDERER_ID = '@local/dsh-qml-highlight/qml'
    const MAX_HIGHLIGHT_CHARS = 500_000

    const KEYWORDS = new Set([
      'as', 'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
      'debugger', 'default', 'delete', 'do', 'else', 'enum', 'export', 'extends', 'finally',
      'for', 'from', 'if', 'import', 'in', 'instanceof', 'let', 'new', 'of', 'on', 'property',
      'readonly', 'required', 'return', 'signal', 'static', 'super', 'switch', 'this',
      'throw', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield',
    ])
    const LITERALS = new Set(['true', 'false', 'null', 'undefined', 'NaN', 'Infinity'])
    const BUILTINS = new Set([
      'parent', 'Behavior', 'bool', 'color', 'coordinate', 'date', 'double', 'enumeration',
      'font', 'geocircle', 'georectangle', 'geoshape', 'int', 'list', 'matrix4x4', 'point',
      'quaternion', 'real', 'rect', 'size', 'string', 'url', 'variant', 'vector2d',
      'vector3d', 'vector4d', 'Promise',
    ])
    const NUMBER = /(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)/y
    const WORD = /[A-Za-z_$][A-Za-z0-9_$]*/y
    const ATTRIBUTE = /([A-Za-z_$][A-Za-z0-9_$]*(?:\.[A-Za-z_$][A-Za-z0-9_$]*)*)([ \t]*):/y
    const FUNCTION_DECLARATION = /function\b[ \t]+[A-Za-z_$][A-Za-z0-9_$]*[ \t]*\([^)\n]*\)/y
    const PUNCTUATION = /(?:===|!==|==|!=|<=|>=|=>|&&|\|\||\?\?|\.\.\.|[{}()[\];,.:?!<>=+\-*/%&|^~@#])/y

    function matchAt(pattern, text, index) {
      pattern.lastIndex = index
      return pattern.exec(text)
    }

    const TOKEN_CLASS = {
      keyword: 'dsh-qml-tok-keyword',
      string: 'dsh-qml-tok-string',
      number: 'dsh-qml-tok-number',
      comment: 'dsh-qml-tok-comment',
      function: 'dsh-qml-tok-function',
      attribute: 'dsh-qml-tok-attribute',
      punctuation: 'dsh-qml-tok-punctuation',
    }

    function isIdentStart(ch) {
      return ch !== undefined && ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch === '_' || ch === '$')
    }

    function isLineStart(text, index) {
      for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
        const ch = text[cursor]
        if (ch === '\n') return true
        if (ch !== ' ' && ch !== '\t') return false
      }
      return true
    }

    function previousNonSpace(text, index) {
      for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
        const ch = text[cursor]
        if (ch === ' ' || ch === '\t') continue
        return ch
      }
      return ''
    }

    function nextNonSpace(text, index) {
      for (let cursor = index; cursor < text.length; cursor += 1) {
        const ch = text[cursor]
        if (!/\s/.test(ch)) return ch
      }
      return ''
    }

    /**
     * Tokenize QML for display. The scanner is a compact, dependency-free
     * highlighter: comments and strings keep priority, then numeric literals,
     * function declarations and line-start properties, keywords/built-ins,
     * object type names and punctuation.
     * @param {string} source - normalized QML source.
     * @param {{ plain?: boolean }} [options] - skip token classification for oversized files.
     * @returns {{ lines: Array<Array<{ text: string, type: string }>> }} source lines of runs.
     */
    function tokenizeQml(source, options = {}) {
      const text = String(source ?? '').replace(/\r\n?/g, '\n')
      const lines = [[]]

      function add(value, type) {
        if (value.length === 0) return
        const parts = value.split('\n')
        for (let part = 0; part < parts.length; part += 1) {
          if (part > 0) lines.push([])
          if (parts[part].length === 0) continue
          const line = lines[lines.length - 1]
          const last = line[line.length - 1]
          if (last !== undefined && last.type === type) last.text += parts[part]
          else line.push({ text: parts[part], type })
        }
      }

      if (options.plain === true) {
        add(text, 'plain')
        return { lines }
      }

      let index = 0
      while (index < text.length) {
        const ch = text[index]
        const next = text[index + 1]

        if (ch === ' ' || ch === '\t' || ch === '\n') {
          let end = index + 1
          while (end < text.length && (text[end] === ' ' || text[end] === '\t' || text[end] === '\n')) end += 1
          add(text.slice(index, end), 'plain')
          index = end
          continue
        }

        if (ch === '/' && next === '/') {
          let end = index + 2
          while (end < text.length && text[end] !== '\n') end += 1
          add(text.slice(index, end), 'comment')
          index = end
          continue
        }

        if (ch === '/' && next === '*') {
          let end = index + 2
          while (end < text.length && !(text[end] === '*' && text[end + 1] === '/')) end += 1
          end = end < text.length ? end + 2 : text.length
          add(text.slice(index, end), 'comment')
          index = end
          continue
        }

        if (ch === '"' || ch === "'") {
          let end = index + 1
          while (end < text.length) {
            if (text[end] === '\\') { end += 2; continue }
            if (text[end] === ch) { end += 1; break }
            if (text[end] === '\n') break
            end += 1
          }
          add(text.slice(index, end), 'string')
          index = end
          continue
        }

        if (ch === '`') {
          let end = index + 1
          while (end < text.length) {
            if (text[end] === '\\') { end += 2; continue }
            if (text[end] === '`') { end += 1; break }
            end += 1
          }
          add(text.slice(index, end), 'string')
          index = end
          continue
        }

        if ((ch >= '0' && ch <= '9') || (ch === '.' && next >= '0' && next <= '9')) {
          const number = matchAt(NUMBER, text, index)
          if (number !== null) {
            add(number[0], 'number')
            index += number[0].length
            continue
          }
        }

        if (isIdentStart(ch)) {
          const word = matchAt(WORD, text, index)[0]
          if (word === 'function') {
            const declaration = matchAt(FUNCTION_DECLARATION, text, index)
            if (declaration !== null) {
              add(declaration[0], 'function')
              index += declaration[0].length
              continue
            }
          }
          if (isLineStart(text, index)) {
            const attribute = matchAt(ATTRIBUTE, text, index)
            if (attribute !== null) {
              if (attribute[1] === 'id') {
                add(attribute[0], 'attribute')
                index += attribute[0].length
                let cursor = index
                while (cursor < text.length && (text[cursor] === ' ' || text[cursor] === '\t')) cursor += 1
                if (cursor > index) {
                  add(text.slice(index, cursor), 'plain')
                  index = cursor
                }
                const value = matchAt(WORD, text, index)
                if (value !== null) {
                  add(value[0], 'string')
                  index += value[0].length
                }
                continue
              }
              add(attribute[1], 'attribute')
              index += attribute[1].length
              continue
            }
          }
          const afterDot = previousNonSpace(text, index) === '.'
          if (!afterDot) {
            if (word === 'function') {
              add(word, 'function')
              index += word.length
              continue
            }
            if (LITERALS.has(word) || BUILTINS.has(word)) {
              add(word, 'number')
              index += word.length
              continue
            }
            if (KEYWORDS.has(word)) {
              add(word, 'keyword')
              index += word.length
              continue
            }
            if (nextNonSpace(text, index + word.length) === '{') {
              add(word, 'function')
              index += word.length
              continue
            }
          }
          add(word, 'plain')
          index += word.length
          continue
        }

        const punctuation = matchAt(PUNCTUATION, text, index)
        if (punctuation !== null) {
          add(punctuation[0], 'punctuation')
          index += punctuation[0].length
          continue
        }

        add(ch, 'plain')
        index += 1
      }

      return { lines }
    }

    /**
     * Normalize source and build display runs. The built-in code renderer trims
     * one trailing newline so the preview does not grow a phantom final line.
     * @param {string} source - raw loaded file text.
     * @returns {{ source: string, lines: Array<Array<{ text: string, type: string }>>, count: number, highlighted: boolean }} preview model.
     */
    function buildModel(source) {
      const normalized = String(source ?? '').replace(/\r\n?/g, '\n')
      const text = normalized.endsWith('\n') ? normalized.slice(0, -1) : normalized
      const highlighted = text.length <= MAX_HIGHLIGHT_CHARS
      const result = tokenizeQml(text, { plain: !highlighted })
      return { source: text, lines: result.lines, count: result.lines.length, highlighted }
    }

    const zh = {
      lang: 'QML',
      copy: '复制源代码',
      copied: '已复制',
    }
    const en = {
      lang: 'QML',
      copy: 'Copy source',
      copied: 'Copied',
    }

    function CopyIcon() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.25, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      },
      h('rect', { x: 5.25, y: 5.25, width: 8.25, height: 8.25, rx: 1.8 }),
      h('path', { d: 'M3.3 10.75h-.55A1.25 1.25 0 0 1 1.5 9.5V2.75A1.25 1.25 0 0 1 2.75 1.5h6.75a1.25 1.25 0 0 1 1.25 1.25v.55' }))
    }

    function CheckIcon() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      }, h('path', { d: 'm3.1 8.3 3.15 3.15 6.65-6.9' }))
    }

    function fallbackCopy(text) {
      if (typeof document === 'undefined') return false
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.setAttribute('readonly', '')
      textarea.style.position = 'fixed'
      textarea.style.top = '0'
      textarea.style.left = '0'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      let copied = false
      try { copied = document.execCommand('copy') } catch { copied = false }
      textarea.remove()
      return copied
    }

    function copyText(text) {
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard !== undefined
          && typeof navigator.clipboard.writeText === 'function') {
          return navigator.clipboard.writeText(text).then(() => true, () => fallbackCopy(text))
        }
      } catch { /* use the selection fallback */ }
      return Promise.resolve(fallbackCopy(text))
    }

    function renderRuns(runs) {
      return runs.map((run, index) => {
        const className = TOKEN_CLASS[run.type]
        return className === undefined ? run.text : h('span', { key: index, className }, run.text)
      })
    }

    /**
     * Document body registered under the QML renderer id.
     * @param {{ content: object, wrap: boolean, scrollportRef: Function, t: Function }} props - owner and locale props.
     * @returns {object | null} QML preview, or null outside the text-page loading mode.
     */
    function QmlPreviewBody({ content, wrap, scrollportRef, t }) {
      const source = content.kind === 'text' ? content.text : ''
      const model = React.useMemo(() => buildModel(source), [source])
      const [copied, setCopied] = React.useState(false)
      const timer = React.useRef(null)
      React.useEffect(() => () => {
        if (timer.current !== null) {
          clearTimeout(timer.current)
          timer.current = null
        }
      }, [])
      const onCopy = React.useCallback(() => {
        if (copied) return
        void copyText(model.source).then((ok) => {
          if (!ok) return
          setCopied(true)
          if (timer.current !== null) clearTimeout(timer.current)
          timer.current = setTimeout(() => {
            timer.current = null
            setCopied(false)
          }, 1200)
        })
      }, [copied, model.source])
      if (content.kind !== 'text') return null

      const lineNumberWidth = Math.max(2, String(model.count).length)
      const codeChildren = []
      for (let index = 0; index < model.lines.length; index += 1) {
        if (index > 0) codeChildren.push('\n')
        codeChildren.push(h('span', {
          key: index,
          className: 'dsh-qml-line',
          'data-textpreview-line': index + 1,
        }, ...renderRuns(model.lines[index])))
      }

      return h('div', {
        className: 'dsh-qml-preview',
        'data-code-preview': '',
        'data-qml-preview': '',
        'data-qml-highlighted': model.highlighted ? 'true' : 'false',
        'data-wrap': wrap ? 'true' : 'false',
        style: { '--dsh-qml-line-number-width': `${lineNumberWidth}ch` },
      },
      h('div', { className: 'dsh-qml-toolbar', 'data-qml-toolbar': '' },
        h('span', { className: 'dsh-qml-lang' }, t('lang')),
        h('button', {
          type: 'button',
          className: 'dsh-qml-copy',
          'aria-label': copied ? t('copied') : t('copy'),
          title: copied ? t('copied') : t('copy'),
          onClick: onCopy,
        }, copied ? h(CheckIcon) : h(CopyIcon))),
      h('div', {
        className: 'dsh-qml-scroll',
        'data-qml-scroll': '',
        ref: scrollportRef,
        tabIndex: 0,
      }, h('pre', { className: 'dsh-qml-pre' }, h('code', null, ...codeChildren))))
    }

    const STYLES = `
.dsh-qml-preview {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  white-space: normal;
  color: var(--shiki-foreground, var(--dsw-alias-label-primary, #1f2328));
}
.dsh-qml-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: none;
  gap: 12px;
  padding: 10px 18px 8px 22px;
  color: var(--dsw-alias-label-secondary, #57606a);
  font: 11px/18px var(--dsw-font-family, system-ui, sans-serif);
}
.dsh-qml-lang {
  flex: none;
  color: var(--dsw-alias-label-tertiary, #6e7781);
  font-family: var(--ds-font-family-code, var(--dsw-font-mono, ui-monospace, monospace));
}
.dsh-qml-copy {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex: none;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-secondary, #57606a);
  cursor: pointer;
}
.dsh-qml-copy:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.12));
}
.dsh-qml-copy:focus-visible,
.dsh-qml-scroll:focus-visible {
  outline: 1px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #4d6bfe));
  outline-offset: 2px;
}
.dsh-qml-scroll {
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  overflow-anchor: none;
  scrollbar-gutter: stable;
}
.dsh-qml-scroll::-webkit-scrollbar-track {
  margin: 2px;
}
.dsh-qml-pre {
  box-sizing: border-box;
  margin: 0;
  padding: 6px 22px 20px;
  min-width: 100%;
  overflow: visible;
  background: transparent !important;
  color: inherit;
  font-family: var(--ds-font-family-code, var(--dsw-font-mono, ui-monospace, monospace));
  font-size: var(--dsh-right-preview-font-size, var(--dsh-code-font-size, 11px));
  font-style: normal;
  font-weight: 400;
  line-height: var(--dsh-right-preview-line-height, calc(19px + var(--dsh-code-font-delta, 0px)));
  tab-size: 4;
}
.dsh-qml-pre code {
  display: block;
  min-width: 100%;
  padding: 0;
  background: none;
  color: inherit;
  font: inherit;
  white-space: normal;
  counter-reset: dsh-qml-line;
}
.dsh-qml-line {
  position: relative;
  display: block;
  min-height: 1lh;
  padding-inline-start: calc(var(--dsh-qml-line-number-width, 3ch) + 12px);
  counter-increment: dsh-qml-line;
  white-space: pre;
  font-variant-ligatures: none;
}
.dsh-qml-line::before {
  position: absolute;
  inset-inline-start: 0;
  width: var(--dsh-qml-line-number-width, 3ch);
  color: var(--dsw-alias-label-tertiary, #6e7781);
  text-align: end;
  content: counter(dsh-qml-line);
  user-select: none;
  pointer-events: none;
}
.dsh-qml-preview[data-wrap='true'] .dsh-qml-line {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: normal;
}
.dsh-qml-tok-keyword {
  color: var(--shiki-token-keyword, #d6336c);
}
.dsh-qml-tok-string {
  color: var(--shiki-token-string, #2f9e44);
}
.dsh-qml-tok-number {
  color: var(--shiki-token-constant, #1c7ed6);
}
.dsh-qml-tok-comment {
  color: var(--shiki-token-comment, #868e96);
  font-style: italic;
}
.dsh-qml-tok-function {
  color: var(--shiki-token-function, #6741d9);
}
.dsh-qml-tok-attribute {
  color: var(--shiki-token-parameter, #e8590c);
}
.dsh-qml-tok-punctuation {
  color: var(--shiki-token-punctuation, #495057);
}
`

    function installStyles() {
      if (typeof document === 'undefined') return () => {}
      const style = document.createElement('style')
      style.setAttribute('data-dsh-qml-highlight', '')
      style.textContent = STYLES
      document.head.appendChild(style)
      return () => { style.remove() }
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en, ja: en, es: en, fr: en, de: en, ru: en, pt: en }), 'qml-highlight: dictionaries')
      ctx.effect(() => installStyles(), 'qml-highlight: styles')
      const t = ctx.locale.bind(NS)
      ctx.effect(() => ctx.documentPreviews.register({
        id: RENDERER_ID,
        extensions: ['qml'],
        priority: 'extension',
        title: () => t('lang'),
        loading: 'text-pages',
        wrap: true,
        sourceLines: true,
      }), 'qml-highlight: renderer metadata')
      ctx.effect(() => ctx.slots.inject('sidebar.right.tab.document', () => ctx.slots.register({
        name: 'sidebar.right.tab.document',
        key: RENDERER_ID,
        locale: NS,
      }, QmlPreviewBody)), 'qml-highlight: renderer body')
    }

    if (globalThis.__DSH_QML_HIGHLIGHT_TEST__ === true) {
      globalThis.__DSH_QML_HIGHLIGHT_TEST_API__ = {
        NS, RENDERER_ID, tokenizeQml, buildModel, QmlPreviewBody, apply,
        zh, en, STYLES, TOKEN_CLASS, MAX_HIGHLIGHT_CHARS,
      }
    }

    return {
      inject: ['slots', 'locale', 'documentPreviews'],
      apply,
    }
  },
})
