import { useState } from 'react';

interface ParsedSegment {
  type: 'text' | 'code';
  content: string;
  lang?: string;
}

function parseMarkdown(md: string): ParsedSegment[] {
  const segments: ParsedSegment[] = [];
  const regex = /```(\w+)?\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(md)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: md.slice(lastIndex, match.index) });
    }
    segments.push({ type: 'code', lang: match[1] || 'text', content: match[2].replace(/\n$/, '') });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < md.length) {
    segments.push({ type: 'text', content: md.slice(lastIndex) });
  }

  if (segments.length === 0) {
    segments.push({ type: 'text', content: md });
  }

  return segments;
}

function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-violet-500/20 bg-slate-950">
      <div className="flex items-center justify-between px-4 py-2 bg-slate-900/80 border-b border-violet-500/20">
        <span className="text-xs font-medium text-violet-200 uppercase tracking-wide">{lang}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 text-xs text-violet-200 hover:text-white transition-colors"
        >
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-sm leading-relaxed">
        <code className="text-violet-50 font-mono">{code}</code>
      </pre>
    </div>
  );
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  // Handle bold, inline code, and links
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)]+)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let i = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    if (match[2]) {
      parts.push(<strong key={`${keyPrefix}-b-${i}`} className="font-semibold text-violet-50">{match[2]}</strong>);
    } else if (match[3]) {
      parts.push(
        <code key={`${keyPrefix}-c-${i}`} className="px-1.5 py-0.5 rounded-md bg-violet-500/10 text-violet-100 text-[0.85em] font-mono">
          {match[3]}
        </code>
      );
    } else if (match[4] && match[5]) {
      parts.push(
        <a key={`${keyPrefix}-a-${i}`} href={match[5]} target="_blank" rel="noopener noreferrer"
          className="text-violet-300 hover:text-violet-200 underline underline-offset-2">
          {match[4]}
        </a>
      );
    }
    lastIndex = regex.lastIndex;
    i++;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function renderTextBlock(text: string, keyPrefix: string): React.ReactNode[] {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];
  let listType: 'ul' | 'ol' | null = null;
  let i = 0;

  const flushList = () => {
    if (listItems.length > 0 && listType) {
      if (listType === 'ul') {
        blocks.push(
          <ul key={`${keyPrefix}-ul-${i++}`} className="my-2 space-y-1 pl-5 list-disc text-violet-100/90">
            {listItems.map((item, idx) => <li key={idx}>{renderInline(item, `${keyPrefix}-li-${idx}`)}</li>)}
          </ul>
        );
      } else {
        blocks.push(
          <ol key={`${keyPrefix}-ol-${i++}`} className="my-2 space-y-1 pl-5 list-decimal text-violet-100/90">
            {listItems.map((item, idx) => <li key={idx}>{renderInline(item, `${keyPrefix}-li-${idx}`)}</li>)}
          </ol>
        );
      }
      listItems = [];
      listType = null;
    }
  };

  for (const line of lines) {
    const ulMatch = line.match(/^\s*[-*]\s+(.*)/);
    const olMatch = line.match(/^\s*\d+\.\s+(.*)/);
    const headingMatch = line.match(/^(#{1,4})\s+(.*)/);

    if (ulMatch) {
      if (listType && listType !== 'ul') flushList();
      listType = 'ul';
      listItems.push(ulMatch[1]);
      continue;
    }
    if (olMatch) {
      if (listType && listType !== 'ol') flushList();
      listType = 'ol';
      listItems.push(olMatch[1]);
      continue;
    }
    flushList();

    if (headingMatch) {
      const level = headingMatch[1].length;
      const sizes: Record<number, string> = {
        1: 'text-xl font-bold mt-4 mb-2',
        2: 'text-lg font-bold mt-3 mb-1.5',
        3: 'text-base font-semibold mt-3 mb-1',
        4: 'text-sm font-semibold mt-2 mb-1',
      };
      blocks.push(
        <div key={`${keyPrefix}-h-${i++}`} className={`${sizes[level]} text-violet-50`}>
          {renderInline(headingMatch[2], `${keyPrefix}-h-${i}`)}
        </div>
      );
    } else if (line.trim() === '') {
      // skip empty lines between blocks
    } else {
      blocks.push(
        <p key={`${keyPrefix}-p-${i++}`} className="my-1.5 text-violet-100/90 leading-relaxed">
          {renderInline(line, `${keyPrefix}-p-${i}`)}
        </p>
      );
    }
  }
  flushList();

  return blocks;
}

export default function MarkdownRenderer({ content }: { content: string }) {
  const segments = parseMarkdown(content);

  return (
    <div className="text-sm">
      {segments.map((seg, idx) => {
        if (seg.type === 'code') {
          return <CodeBlock key={idx} code={seg.content} lang={seg.lang} />;
        }
        return <div key={idx}>{renderTextBlock(seg.content, `seg-${idx}`)}</div>;
      })}
    </div>
  );
}
