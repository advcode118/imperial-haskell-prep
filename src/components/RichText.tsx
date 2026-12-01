import { Fragment, type ReactNode } from 'react';

const INLINE = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g;

/** Inline Markdown subset used by content YAML: `code`, **strong**, *em*. */
export function Inline({ text }: { text: string }) {
  const parts = text.split(INLINE);
  return (
    <>
      {parts.map((p, i) => {
        if (p.length > 2 && p.startsWith('`') && p.endsWith('`')) {
          return <code key={i}>{p.slice(1, -1)}</code>;
        }
        if (p.length > 4 && p.startsWith('**') && p.endsWith('**')) {
          return <strong key={i}>{p.slice(2, -2)}</strong>;
        }
        if (p.length > 2 && p.startsWith('*') && p.endsWith('*')) {
          return <em key={i}>{p.slice(1, -1)}</em>;
        }
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </>
  );
}

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'ul' | 'ol'; items: string[] }
  | { kind: 'code'; text: string };

const BULLET = /^\s*[-*]\s+/;
const NUMBERED = /^\s*\d+\.\s+/;

function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n/g, '\n').trimEnd().split('\n');
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    if (line.trim() === '') {
      i++;
    } else if (line.startsWith('    ')) {
      const buf: string[] = [];
      while (i < lines.length && ((lines[i] ?? '').startsWith('    ') || (lines[i] ?? '').trim() === '')) {
        buf.push((lines[i] ?? '').slice(4));
        i++;
      }
      blocks.push({ kind: 'code', text: buf.join('\n').trimEnd() });
    } else if (BULLET.test(line) || NUMBERED.test(line)) {
      const marker = BULLET.test(line) ? BULLET : NUMBERED;
      const items: string[] = [];
      while (i < lines.length && (lines[i] ?? '').trim() !== '') {
        const l = lines[i] ?? '';
        if (marker.test(l)) items.push(l.replace(marker, ''));
        else if (items.length > 0) items[items.length - 1] += ` ${l.trim()}`;
        i++;
      }
      blocks.push({ kind: marker === BULLET ? 'ul' : 'ol', items });
    } else {
      const buf: string[] = [];
      while (
        i < lines.length &&
        (lines[i] ?? '').trim() !== '' &&
        !BULLET.test(lines[i] ?? '') &&
        !NUMBERED.test(lines[i] ?? '') &&
        !(lines[i] ?? '').startsWith('    ')
      ) {
        buf.push((lines[i] ?? '').trim());
        i++;
      }
      blocks.push({ kind: 'p', text: buf.join(' ') });
    }
  }
  return blocks;
}

/** Block-level renderer: paragraphs, bullet/numbered lists, and 4-space-indented code. */
export function RichText({ text, className }: { text: string; className?: string }) {
  const out: ReactNode[] = parseBlocks(text).map((b, idx) => {
    if (b.kind === 'code') {
      return (
        <pre key={idx} tabIndex={0}>
          <code>{b.text}</code>
        </pre>
      );
    }
    if (b.kind !== 'p') {
      const Tag = b.kind;
      return (
        <Tag key={idx}>
          {b.items.map((it, j) => (
            <li key={j}>
              <Inline text={it} />
            </li>
          ))}
        </Tag>
      );
    }
    return (
      <p key={idx}>
        <Inline text={b.text} />
      </p>
    );
  });
  return <div className={className ? `rich ${className}` : 'rich'}>{out}</div>;
}
