import React, { useMemo, useState } from 'react';
import { marked } from 'marked';
import { codeName, colourCode } from '../format/code/colours';
import { readCodeInfo } from '../format/codeInfo';
import type { BoxProps } from '../theme';
import { Markdown } from './Markdown';
import { Safely } from './Safely';
import { useLanguages } from './useLanguages';

const CodeBlock: React.FC<{ code: string; info: string; Box: React.ComponentType<BoxProps>; stage: boolean }> = ({ code, info, Box, stage }) => {
  const { language, label, note, lines } = useMemo(() => readCodeInfo(info), [info]);
  const ready = useLanguages(language);
  const rows = useMemo(() => colourCode(code, language), [code, language, ready]);
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }, () => undefined);
  };
  const body = (
    <div className="ski-code" role="group" aria-label={codeName(language)}>
      <pre><code>
        {rows.map((row, i) => (
          <span key={i} className={lines.includes(i + 1) ? 'ski-code-line ski-code-here' : 'ski-code-line'}>
            {row.map((piece, j) => (piece.colour ? <span key={j} className={`ski-code-${piece.colour}`}>{piece.text}</span> : piece.text))}
          </span>
        ))}
      </code></pre>
      {!stage && <button type="button" className="ski-copy" data-no-advance onClick={copy}>{copied ? 'Copied!' : 'Copy'}</button>}
    </div>
  );
  return <Safely instead={body}><Box kind="code" label={label} note={note} stage={stage}>{body}</Box></Safely>;
};

/** Markdown with each code block taken out and put in the theme's box. */
export const splitCode = (text: string, Box: React.ComponentType<BoxProps>, stage: boolean): React.ReactNode[] => {
  const tokens = marked.lexer(text);
  // "[name]: address" lines work from anywhere, so every part gets them.
  const links = tokens.filter((token) => token.type === 'def').map((token) => token.raw).join('\n');
  const parts: React.ReactNode[] = [];
  let prose = '';
  const flush = () => {
    if (prose.trim()) parts.push(<Markdown key={parts.length} content={`${prose}${links && `\n\n${links}`}`} />);
    prose = '';
  };
  for (const token of tokens) {
    if (token.type === 'def') continue;
    if (token.type !== 'code') prose += token.raw;
    else {
      flush();
      parts.push(<CodeBlock key={parts.length} code={token.text} info={token.lang ?? ''} Box={Box} stage={stage} />);
    }
  }
  flush();
  return parts;
};
