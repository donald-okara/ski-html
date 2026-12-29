import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Copy, Plus, X } from 'lucide-react';
import { marked } from 'marked';
import type { Theme } from '../../theme';
import { IconButton } from '../controls';
import { EMPTY, listFor } from './lists';
import { placeForExample, search, type Block, type Page, type Part } from './read';

interface Props {
  parts: Part[];
  /** The one the slides have now. */
  theme: Theme;
  onClose: () => void;
  /** Answers with what it did. */
  onAdd: (example: string, where: 'slide' | 'things') => string;
}

/** The manual, beside the work. */
export const Manual: React.FC<Props> = ({ parts, theme, onClose, onAdd }) => {
  const pages = useMemo(() => parts.flatMap((part) => part.pages), [parts]);
  const known = useMemo(() => ({ cues: theme.cues, mac: /mac|iphone|ipad/i.test(navigator.platform) }), [theme]);
  const [at, setAt] = useState<{ page: string; section?: string } | null>(null);
  const [query, setQuery] = useState('');
  const [said, setSaid] = useState('');
  const panel = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const page = at && pages.find((one) => one.id === at.page);
  const hits = useMemo(
    () => search(parts, query, (name) => (listFor(name, known) ?? []).map((row) => [row.name, row.code, ...(row.keys ?? []), row.says].filter(Boolean).join(' ')).join('\n')),
    [parts, query, known]
  );

  // The keyboard goes in when it opens, and back to where it was when it closes.
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    panel.current!.focus();
    return () => {
      if (from?.isConnected && from !== document.body) from.focus({ preventScroll: true });
    };
  }, []);

  const open = (to: typeof at) => {
    setQuery('');
    setSaid('');
    setAt(to && { ...to });
  };
  useLayoutEffect(() => {
    const el = body.current!;
    el.scrollTop = 0;
    if (!at) return;
    const heading = [...el.querySelectorAll<HTMLElement>('h3, h4')].find((one) => one.textContent === (at.section || page?.title));
    if (at.section) heading?.scrollIntoView({ block: 'start' });
    heading?.focus({ preventScroll: true });
  }, [at]);

  /** Links in the manual go to its own pages. The rest are left alone. */
  const follow = (e: React.MouseEvent) => {
    const link = (e.target as Element).closest('a[href^="#"]');
    if (!link) return;
    e.preventDefault();
    open({ page: link.getAttribute('href')!.slice(1) });
  };
  const step = page ? pages.indexOf(page) : -1;

  return (
    <aside
      ref={panel} className="ski-manual" aria-label="Manual" tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        if (query) setQuery('');
        else onClose();
      }}
    >
      <header>
        <h2>Manual</h2>
        <span className="ski-space" />
        <IconButton name="Close the manual" title="Close (?)" onClick={onClose}><X /></IconButton>
      </header>
      <input type="search" aria-label="Search the manual" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="ski-manual-body" ref={body} onClick={follow}>
        {query.trim() ? (
          <>
            <p className="ski-quiet" role="status">{hits.length ? `${hits.length === 1 ? 'One place' : `${hits.length} places`} to look` : 'Nothing found. Try one word, such as “picture”.'}</p>
            <ul className="ski-manual-hits">
              {hits.map(({ page: found, section, about }, i) => (
                <li key={i}><button type="button" onClick={() => open({ page: found.id, section: section.title })}>
                  <b>{section.title || found.title}</b>{section.title && <small>{found.title}</small>}<span>{about}</span>
                </button></li>
              ))}
            </ul>
          </>
        ) : page ? (
          <>
            <button type="button" className="ski-manual-back" onClick={() => open(null)}><ArrowLeft />All pages</button>
            <article>
              <h3 tabIndex={-1}>{page.title}</h3>
              {page.sections.map((section) => (
                <React.Fragment key={section.title}>
                  {section.title && <h4 tabIndex={-1}>{section.title}</h4>}
                  {section.blocks.map((block, i) => <Shown key={`${page.id}-${i}`} block={block} known={known} onAdd={(text, where) => setSaid(onAdd(text, where))} />)}
                </React.Fragment>
              ))}
            </article>
            <nav aria-label="Next page">
              {pages[step + 1] && <button type="button" className="ski-button" onClick={() => open({ page: pages[step + 1].id })}>{pages[step + 1].title}<ArrowRight /></button>}
            </nav>
          </>
        ) : (
          <nav aria-label="All pages">
            {parts.map((part) => (
              <section key={part.title}>
                <h3>{part.title}</h3>
                <ul>{part.pages.map((one) => <li key={one.id}><button type="button" onClick={() => open({ page: one.id })}>{one.title}</button></li>)}</ul>
              </section>
            ))}
          </nav>
        )}
      </div>
      <p className="ski-manual-said" role="status">{said}</p>
    </aside>
  );
};

type Known = Parameters<typeof listFor>[1] & {};

type Adds = (example: string, where: 'slide' | 'things') => void;

const Shown: React.FC<{ block: Block; known: Known; onAdd: Adds }> = ({ block, known, onAdd }) => {
  if (block.kind === 'text') return <Words text={block.text} />;
  if (block.kind === 'example') return <Example text={block.text} known={known} onAdd={onAdd} />;
  const rows = listFor(block.name, known) ?? [];
  if (!rows.length) return <p>{EMPTY[block.name]}</p>;
  return (
    <dl>
      {rows.map((row, i) => (
        <div key={i}>
          <dt>{row.name && <b>{row.name}</b>}{row.code && <code>{row.code}</code>}{row.keys?.map((key) => <kbd key={key}>{key}</kbd>)}</dt>
          <dd>{row.says}</dd>
        </div>
      ))}
    </dl>
  );
};

/** Only ever the manual's own words, which come with Ski and the theme. */
const Words: React.FC<{ text: string }> = ({ text }) => {
  const html = useMemo(() => ({ __html: marked.parse(text, { gfm: true, breaks: false }) as string }), [text]);
  return <div className="ski-manual-words" dangerouslySetInnerHTML={html} />;
};

const Example: React.FC<{ text: string; known: Known; onAdd: Adds }> = ({ text, known, onAdd }) => {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  const where = placeForExample(text, known.cues);
  useEffect(() => {
    if (!copied) return;
    const soon = setTimeout(() => setCopied(null), 2500);
    return () => clearTimeout(soon);
  }, [copied]);
  return (
    <figure>
      <pre tabIndex={0} aria-label="Example"><code>{text}</code></pre>
      <figcaption>
        <button type="button" className="ski-button" onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied('yes'), () => setCopied('no'))}>
          {copied === 'yes' ? <><Check />Copied</> : <><Copy />Copy</>}
        </button>
        {where && <button type="button" className="ski-button" onClick={() => onAdd(text, where)}><Plus />{where === 'slide' ? 'Add as a slide' : 'Add to this slide'}</button>}
        {copied === 'no' && <span role="status">The browser didn’t allow it. Select the words and copy them.</span>}
      </figcaption>
    </figure>
  );
};
