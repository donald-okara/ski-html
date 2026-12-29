import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { marked, Renderer, type Tokens } from 'marked';
import { codeName, colourCode } from '../format/code/colours';
import { languagesIn } from '../format/code/languages.mjs';
import { readCodeInfo } from '../format/codeInfo';
import { useLanguages } from './useLanguages';

marked.setOptions({ gfm: true, breaks: true });

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The page marked makes, with colours in its code and a name for screen readers. The text stays the same. */
class WithColours extends Renderer {
  override code(token: Tokens.Code) {
    const { language } = readCodeInfo(token.lang ?? '');
    const rows = colourCode(token.text.replace(/\n$/, ''), language);
    const code = rows.map((row) => row.map(({ text, colour }) => (colour ? `<span class="ski-code-${colour}">${escape(text)}</span>` : escape(text))).join('')).join('\n');
    return super.code(token)
      .replace('<pre>', () => `<pre role="group" aria-label="${escape(codeName(language))}">`)
      .replace(/(<code[^>]*>)[\s\S]*?(\n?)(?=<\/code>)/, (_, open: string, end: string) => `${open}${code}${end}`);
  }
}
const renderer = new WithColours();

interface MarkdownProps {
  content: string;
}

export const Markdown: React.FC<MarkdownProps> = ({ content }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const ready = useLanguages(useMemo(() => languagesIn(content || '').join(' '), [content]));
  const htmlContent = useMemo(() => marked.parse(content || '', { renderer }) as string, [content, ready]);

  // Enhance code blocks with copy buttons and styling, before anything is painted
  useLayoutEffect(() => {
    if (!containerRef.current) return;

    const preElements = containerRef.current.querySelectorAll('pre');
    preElements.forEach((pre, index) => {
      // Check if button already added
      if (pre.querySelector('.ski-copy')) return;

      pre.style.position = 'relative';

      const codeElement = pre.querySelector('code');
      const textToCopy = codeElement ? codeElement.innerText : pre.innerText;

      // Extract language if class exists (e.g. class="language-kotlin")
      const langClass = Array.from(codeElement?.classList || []).find((c) =>
        c.startsWith('language-')
      );
      const lang = langClass ? langClass.replace('language-', '') : '';

      const header = document.createElement('div');
      header.className =
        'ski-code-bar';
      header.innerHTML = `<span>${lang || 'code'}</span>`;

      const copyBtn = document.createElement('button');
      copyBtn.className =
        'ski-copy';
      copyBtn.innerHTML = '<span>Copy</span>';

      copyBtn.onclick = (e) => {
        e.preventDefault();
        navigator.clipboard.writeText(textToCopy);
        copyBtn.innerHTML = '<span class="ski-copied">Copied!</span>';
        setTimeout(() => {
          copyBtn.innerHTML = '<span>Copy</span>';
        }, 2000);
      };

      header.appendChild(copyBtn);
      pre.insertBefore(header, pre.firstChild);
    });
  }, [htmlContent]);

  return (
    <div
      ref={containerRef}
      className="ski-text"
      dangerouslySetInnerHTML={{ __html: htmlContent }}
    />
  );
};
