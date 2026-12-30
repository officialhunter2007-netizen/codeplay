import { Fragment, type ReactNode } from 'react';
import { HighlightedCode, TeacherInlineText, spokenTeacherText } from './TeacherText';

type TeacherBlock =
  | { kind: 'paragraph' | 'heading'; text: string }
  | { kind: 'list'; ordered: boolean; start: number; items: string[] }
  | { kind: 'code'; text: string; language: string }
  | { kind: 'table'; rows: string[][] };

interface InlineSegment {
  text: string;
  strong: boolean;
}

function parseBlocks(text: string): TeacherBlock[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: TeacherBlock[] = [];
  let paragraph: string[] = [];
  let list: Extract<TeacherBlock, { kind: 'list' }> | null = null;

  const flushParagraph = () => {
    const value = paragraph.join('\n').trim();
    if (value) blocks.push({ kind: 'paragraph', text: value });
    paragraph = [];
  };
  const flushList = () => {
    if (list?.items.length) blocks.push(list);
    list = null;
  };
  const flushText = () => {
    flushParagraph();
    flushList();
  };

  for (let index = 0; index < lines.length;) {
    const line = lines[index];
    const fence = line.match(/^\s{0,3}```([A-Za-z0-9_+#.-]*)\s*$/);
    if (fence) {
      flushText();
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !/^\s{0,3}```\s*$/.test(lines[index])) {
        code.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push({ kind: 'code', text: code.join('\n'), language: fence[1] ?? '' });
      continue;
    }

    if (!line.trim()) {
      flushText();
      index += 1;
      continue;
    }

    if (/^\s*\|/.test(line)) {
      flushText();
      const rows: string[][] = [];
      // صفوف تبدأ بـ | ؛ الصف الأخير قد يكون ناقصاً أثناء الظهور التدريجي.
      while (index < lines.length && /^\s*\|/.test(lines[index])) {
        const cells = lines[index].trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());
        if (!cells.every((cell) => /^:?-*:?$/.test(cell))) rows.push(cells);
        index += 1;
      }
      if (rows.length) blocks.push({ kind: 'table', rows });
      continue;
    }

    const item = line.match(/^\s*(?:([-+*])|(\d+)[.)])\s+(.*)$/);
    if (item) {
      flushParagraph();
      const ordered = Boolean(item[2]);
      const start = ordered ? Number(item[2]) : 1;
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { kind: 'list', ordered, start, items: [] };
      }
      list.items.push(item[3]);
      index += 1;
      continue;
    }
    if (list && list.items.length && /^[ \t]+\S/.test(line)) {
      list.items[list.items.length - 1] += `\n${line.trim()}`;
      index += 1;
      continue;
    }

    const heading = line.match(/^\s{0,3}#{1,3}\s+(.+?)\s*#*\s*$/);
    const emphasisHeading = line.match(/^\s*\*\*([^*\n]+)\*\*\s*$/);
    if (heading || emphasisHeading) {
      flushText();
      blocks.push({ kind: 'heading', text: (heading?.[1] ?? emphasisHeading?.[1] ?? '').trim() });
      index += 1;
      continue;
    }

    flushList();
    paragraph.push(line.trim());
    index += 1;
  }

  flushText();
  return blocks;
}

/** يفهم التأكيد فقط خارج مقتطفات الكود، ويتسامح مع علامة لم تكتمل أثناء الظهور التدريجي. */
function inlineSegments(text: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  let start = 0;
  let strong = false;
  let inCode = false;
  let index = 0;

  const push = (end: number) => {
    if (end <= start) return;
    segments.push({ text: text.slice(start, end), strong });
  };

  while (index < text.length) {
    if (text[index] === '`') {
      inCode = !inCode;
      index += 1;
      continue;
    }
    if (!inCode && text.startsWith('**', index)) {
      push(index);
      strong = !strong;
      index += 2;
      start = index;
      continue;
    }
    index += 1;
  }
  push(text.length);
  return segments;
}

function stripEmphasis(text: string): string {
  return inlineSegments(text).map((segment) => segment.text).join('');
}

function plainInlineText(text: string): string {
  return stripEmphasis(text).replace(/`/g, '');
}

export function teacherMessagePlainText(text: string): string {
  return parseBlocks(text).map((block) => {
    if (block.kind === 'code') return block.text;
    if (block.kind === 'table') return block.rows.map((row) => row.map(plainInlineText).join('، ')).join('. ');
    if (block.kind === 'list') return block.items.map(plainInlineText).join('، ');
    return plainInlineText(block.text);
  }).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

export function spokenTeacherMessage(text: string): string {
  return spokenTeacherText(teacherMessagePlainText(text));
}

function renderInline(source: string, deferPartial: boolean): ReactNode {
  // تغميق عدد وحده يقطع العملية الحسابية التي هو جزء منها.
  const text = source.replace(/\*\*(\d+(?:\.\d+)?)\*\*/g, '$1');
  const segments = inlineSegments(text);
  const endsWithDelimiter = /(?:\*\*|`)\s*$/.test(text);
  return segments.map((segment, index) => {
    const content = <TeacherInlineText
      text={segment.text}
      deferPartial={deferPartial && !endsWithDelimiter && index === segments.length - 1}
    />;
    return segment.strong
      ? <strong key={`strong-${index}`}>{content}</strong>
      : <Fragment key={`text-${index}`}>{content}</Fragment>;
  });
}

type SectionKind = 'action' | 'predict' | 'result' | 'why' | 'note';

const labelPattern = /^\*\*([^*\n]{1,24}[:؟])\*\*/;

function sectionKind(label: string): SectionKind {
  if (/^(افعل|دورك|المطلوب|جرّب)/.test(label)) return 'action';
  if (/^توقّ?ع/.test(label)) return 'predict';
  if (/^(سيظهر|الناتج)/.test(label)) return 'result';
  if (/^(لماذا|السياق)/.test(label)) return 'why';
  return 'note';
}

/** كل عنوان مثل «افعل:» في أول السطر يبدأ قسماً مستقلاً. */
function splitSections(text: string): string[] {
  return text.split(/\n(?=\*\*[^*\n]{1,24}[:؟]\*\*)/);
}

/** يقسم الفقرة إلى جمل، ولا يقطع داخل الكود أو التغميق. العناصر الفردية هي الفواصل. */
function splitSentences(text: string): string[] {
  const out: string[] = [];
  let start = 0;
  let inCode = false;
  let strong = false;
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === '`') inCode = !inCode;
    else if (!inCode && text.startsWith('**', index)) { strong = !strong; index += 1; }
    else if (!inCode && !strong && /\s/.test(text[index])
      && (text[index] === '\n' || /[.!؟](?:\*\*)?$/.test(text.slice(start, index)))) {
      const gap = /^\s+/.exec(text.slice(index))![0];
      out.push(text.slice(start, index), gap);
      index += gap.length - 1;
      start = index + 1;
    }
  }
  out.push(text.slice(start));
  return out;
}

// سطر كود كامل (فيه مسافة وينتهي بـ ; أو قوس معقوف) يُقرأ أسهل وحده، لا وسط الجملة العربية.
const statementPattern = /(`[^`\n]*\s[^`\n]*[;{}]`[.،؛:,]?)/;

function renderLine(line: string, deferPartial: boolean, key: number): ReactNode {
  const pieces = line.split(statementPattern);
  return pieces.map((piece, index) => {
    if (!piece.trim()) return piece;
    const last = deferPartial && index === pieces.length - 1;
    const statement = index % 2 === 1 && (pieces.slice(0, index).join('').split('**').length % 2 === 1);
    if (!statement) return <span className="coach-line" key={`${key}-${index}`}>{renderInline(piece.trim(), last)}</span>;
    const end = piece.lastIndexOf('`') + 1;
    return (
      <span className="coach-line coach-line-code" key={`${key}-${index}`}>
        {renderInline(piece.slice(0, end), false)}
        {piece.slice(end) && <span className="sr-only">{piece.slice(end)}</span>}
      </span>
    );
  });
}

/** فقرة أو بند: جملة واحدة بلا عنوان ولا سطر كود تبقى كما هي، وما عداها يُرتَّب في أسطر. */
function proseContent(text: string, deferPartial: boolean): { structured: boolean; kind?: SectionKind; content: ReactNode } {
  const match = labelPattern.exec(text);
  const body = match ? text.slice(match[0].length) : text;
  const sentences = splitSentences(body.trim());
  if (!match && sentences.length === 1 && !statementPattern.test(body)) {
    return { structured: false, content: renderInline(text, deferPartial) };
  }
  return {
    structured: true,
    kind: match ? sectionKind(match[1]) : undefined,
    content: (
      <>
        {match && <strong className="coach-label">{renderInline(match[1], false)}</strong>}
        {match && body && ' '}
        {sentences.map((sentence, index) => (index % 2
          ? sentence
          : <Fragment key={index}>{renderLine(sentence, deferPartial && index === sentences.length - 1, index)}</Fragment>))}
      </>
    ),
  };
}

export function TeacherRichText({ text, revealing = false }: { text: string; revealing?: boolean }): ReactNode {
  const blocks = parseBlocks(text);
  return (
    <div className="coach-rich-text">
      {blocks.map((block, index) => {
        const key = `${block.kind}-${index}`;
        const deferPartial = revealing && index === blocks.length - 1;
        if (block.kind === 'code') {
          return (
            <pre className="coach-code-block" dir="ltr" data-language={block.language || undefined} key={key}>
              <code><HighlightedCode text={block.text} /></code>
            </pre>
          );
        }
        if (block.kind === 'table') {
          const [head, ...body] = block.rows;
          return (
            <table className="coach-text-table" key={key}>
              <thead><tr>{head.map((cell, column) => <th key={column}>{renderInline(cell, false)}</th>)}</tr></thead>
              <tbody>{body.map((row, rowIndex) => (
                <tr key={rowIndex}>{row.map((cell, column) => <td key={column}>{renderInline(cell, false)}</td>)}</tr>
              ))}</tbody>
            </table>
          );
        }
        if (block.kind === 'heading') {
          const kind = /[:؟]$/.test(block.text) ? sectionKind(block.text) : undefined;
          return <h3 className="coach-text-heading" data-kind={kind} key={key}>{renderInline(block.text, deferPartial)}</h3>;
        }
        if (block.kind === 'list') {
          const items = block.items.map((item, itemIndex) => {
            const line = proseContent(item, deferPartial && itemIndex === block.items.length - 1);
            return <li className={line.structured ? 'coach-structured' : undefined} key={`item-${itemIndex}`}>{line.content}</li>;
          });
          return block.ordered
            ? <ol className="coach-text-list" start={block.start} key={key}>{items}</ol>
            : <ul className="coach-text-list" key={key}>{items}</ul>;
        }
        const sections = splitSections(block.text);
        return sections.map((section, sectionIndex) => {
          const prose = proseContent(section, deferPartial && sectionIndex === sections.length - 1);
          return (
            <p
              className={prose.structured ? 'coach-text-block coach-structured' : 'coach-text-block'}
              data-kind={prose.kind}
              key={`${key}-${sectionIndex}`}
            >
              {prose.content}
            </p>
          );
        });
      })}
    </div>
  );
}
