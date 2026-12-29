import React, { useEffect, useRef } from 'react';
import { marked } from 'marked';

marked.setOptions({ gfm: true, breaks: true });

interface MarkdownProps {
  content: string;
}

export const Markdown: React.FC<MarkdownProps> = ({ content }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const htmlContent = marked.parse(content || '') as string;

  // Enhance code blocks with copy buttons and styling after render
  useEffect(() => {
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
