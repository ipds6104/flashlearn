import katex, { type KatexOptions } from 'katex';
import type { MarkedExtension, TokenizerAndRendererExtension } from 'marked';

const LEFT_BOUNDARY_RE = /[\s([{'"“‘«—–*:/+-]/;
const INLINE_MATH_RE = /^\$(?!\$)([^\s$](?:\\.|[^\\$\n])*?)\$(?![$\d])/;
const INLINE_DISPLAY_RE = /^\$\$(?!\$)((?:\\.|[^\\$\n])+?)\$\$/;
const BLOCK_MULTILINE_RE = /^(\${2})\n((?:\\[^]|[^\\])+?)\n\1(?:\n|$)/;
const BLOCK_SINGLELINE_RE = /^(\${2})([^$\n]+?)\1(?:\n|$)/;
const RIGHT_BOUNDARY_RE = /^$|[\s?!.,;:)\]}'"”’»—–*/-]/;
const MATH_OPERATOR_RE = /[\\^_=<>+*/{}[\]()]/;

function isValidInlineMathBody(body: string, nextChar: string): boolean {
  if (!body || /\s$/.test(body)) return false;
  if (!RIGHT_BOUNDARY_RE.test(nextChar)) return false;
  // Guard currency ranges like "$10 per bulan atau $20"
  if (/^\d/.test(body) && /\s/.test(body) && !MATH_OPERATOR_RE.test(body)) {
    return false;
  }
  return true;
}

function matchInlineAt(src: string): { raw: string; text: string; displayMode: boolean } | null {
  if (src.startsWith('$$')) {
    const m = src.match(INLINE_DISPLAY_RE);
    if (!m) return null;
    const text = m[1].trim();
    return text ? { raw: m[0], text, displayMode: true } : null;
  }
  const m = src.match(INLINE_MATH_RE);
  if (!m) return null;
  const body = m[1];
  const nextChar = src.charAt(m[0].length);
  if (!isValidInlineMathBody(body, nextChar)) return null;
  return { raw: m[0], text: body.trim(), displayMode: false };
}

function createInlineExtension(options: KatexOptions): TokenizerAndRendererExtension {
  return {
    name: 'inlineKatexSafe',
    level: 'inline',
    start(src: string) {
      let offset = 0;
      while (offset < src.length) {
        const idx = src.indexOf('$', offset);
        if (idx === -1) return undefined;
        if (idx > 0 && src.charAt(idx - 1) === '\\') {
          offset = idx + 1;
          continue;
        }
        const sub = src.slice(idx);
        if (sub.startsWith('$$')) {
          if (matchInlineAt(sub)) return idx;
          offset = idx + 2;
          continue;
        }
        const prevChar = idx === 0 ? '' : src.charAt(idx - 1);
        if (idx === 0 || LEFT_BOUNDARY_RE.test(prevChar)) {
          if (matchInlineAt(sub)) return idx;
        }
        offset = idx + 1;
      }
      return undefined;
    },
    tokenizer(src: string) {
      const matched = matchInlineAt(src);
      if (!matched) return undefined;
      return {
        type: 'inlineKatexSafe',
        raw: matched.raw,
        text: matched.text,
        displayMode: matched.displayMode,
      };
    },
    renderer(token) {
      return katex.renderToString(token.text, {
        ...options,
        displayMode: Boolean(token.displayMode),
      });
    },
  };
}

function createBlockExtension(options: KatexOptions): TokenizerAndRendererExtension {
  return {
    name: 'blockKatexSafe',
    level: 'block',
    tokenizer(src: string) {
      const multi = src.match(BLOCK_MULTILINE_RE);
      if (multi) {
        return { type: 'blockKatexSafe', raw: multi[0], text: multi[2].trim(), displayMode: true };
      }
      const single = src.match(BLOCK_SINGLELINE_RE);
      if (single) {
        return { type: 'blockKatexSafe', raw: single[0], text: single[2].trim(), displayMode: true };
      }
      return undefined;
    },
    renderer(token) {
      return `${katex.renderToString(token.text, { ...options, displayMode: true })}\n`;
    },
  };
}

export function markedKatexSafe(options: KatexOptions = {}): MarkedExtension {
  return {
    extensions: [createInlineExtension(options), createBlockExtension(options)],
  };
}
