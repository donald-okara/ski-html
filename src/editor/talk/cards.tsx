import React, { useRef } from 'react';
import { flushSync } from 'react-dom';
import { ArrowDown, ArrowUp, Bold, Code, CircleQuestionMark, Image, List, ListOrdered, ChartColumn, MonitorPlay, Plus, QrCode, Trash2, Type, X } from 'lucide-react';
import type { ComposePiece } from '../../compose/ComposeDemo';
import type { DemoRegistry } from '../../context';
import { LANGUAGES, languageOf } from '../../format/code/languages.mjs';
import { NO_FRAME, readDemo, writeDemo } from '../../format/demoLine.mjs';
import { readCodeInfo, withLanguage } from '../../format/codeInfo';
import { parseChart } from '../../format/parseChart';
import type { ItemKind } from '../text/outline';
import {
  addColumn, addRow, isSettingName, readChart, removeColumn, removeRow, setCell, setColumn, setLabel, setSetting, setType, toGroups, type ChartType,
} from '../text/chart';
import { CHARTS, FRAMES, VERSIONS } from '../choices';
import { Choice, Field, Growing, IconButton, Pick, useTyped } from '../controls';
import { pictureSource, readPicture, writePicture } from './picture';

// One card for each thing on a slide, with the boxes that change it.

export const KINDS: Record<ItemKind, { name: string; icon: React.ReactNode }> = {
  text: { name: 'Text', icon: <Type /> },
  picture: { name: 'Picture', icon: <Image /> },
  chart: { name: 'Chart', icon: <ChartColumn /> },
  code: { name: 'Code', icon: <Code /> },
  demo: { name: 'Demo', icon: <MonitorPlay /> },
  qr: { name: 'QR code', icon: <QrCode /> },
  kept: { name: 'Kept as it is', icon: <CircleQuestionMark /> },
};

interface CardProps {
  kind: ItemKind;
  /** Which one, for the keyboard to find: "item-0". */
  id: string;
  /** null when it can't move further. */
  onUp: (() => void) | null;
  onDown: (() => void) | null;
  onRemove: (() => void) | null;
  children: React.ReactNode;
}
export const Card: React.FC<CardProps> = ({ kind, id, onUp, onDown, onRemove, children }) => (
  <section className="ski-card-edit" data-focus={id} data-kind={kind} aria-label={KINDS[kind].name}>
    <header>
      {KINDS[kind].icon}<b>{KINDS[kind].name}</b><span className="ski-space" />
      <IconButton name={`Move ${KINDS[kind].name.toLowerCase()} up`} title="Move up. Past the top, it joins the step before" onClick={onUp ?? undefined} disabled={!onUp}><ArrowUp /></IconButton>
      <IconButton name={`Move ${KINDS[kind].name.toLowerCase()} down`} title="Move down. Past the end, it joins the next step" onClick={onDown ?? undefined} disabled={!onDown}><ArrowDown /></IconButton>
      <IconButton name={`Delete ${KINDS[kind].name.toLowerCase()}`} title="Delete. Undo brings it back" onClick={onRemove ?? undefined} disabled={!onRemove}><Trash2 /></IconButton>
    </header>
    {children}
  </section>
);

/** What Enter does in a list: carries on with the next bullet or number, or ends the list. */
const nextLine = (before: string): { insert: string; cut: number } | null => {
  const line = before.slice(before.lastIndexOf('\n') + 1);
  const mark = line.match(/^(\s*)(?:([-*+])|(\d+)([.)]))\s+/);
  if (!mark) return null;
  if (line.length === mark[0].length) return { insert: '', cut: line.length };
  return { insert: `\n${mark[1]}${mark[2] ?? `${Number(mark[3]) + 1}${mark[4]}`} `, cut: 0 };
};

export const TextCard: React.FC<{ value: string; write: (words: string) => void; tick: number; onFocus: () => void; onBlur: () => void }> = ({ value, write, tick, onFocus, onBlur }) => {
  const typed = useTyped(value, write, tick);
  const box = useRef<HTMLTextAreaElement>(null);
  /** Drawn at once, so the pointer is in place before the next key. */
  const put = (words: string, from: number, to: number) => {
    const el = box.current!;
    el.focus();
    const next = el.value.slice(0, from) + words + el.value.slice(to);
    flushSync(() => typed.onChange({ target: { value: next } }));
    el.setSelectionRange(from + words.length, from + words.length);
  };
  const bold = () => {
    const { selectionStart: a, selectionEnd: b, value: all } = box.current!;
    put(`**${all.slice(a, b) || 'words'}**`, a, b);
  };
  const list = (mark: (i: number) => string) => {
    const { selectionStart, selectionEnd, value: all } = box.current!;
    const a = all.lastIndexOf('\n', selectionStart - 1) + 1;
    const end = all.indexOf('\n', selectionEnd);
    const b = end < 0 ? all.length : end;
    const lines = all.slice(a, b).split('\n');
    const marked = lines.every((line) => /^\s*([-*+]|\d+[.)])\s/.test(line));
    put(lines.map((line, i) => (marked ? line.replace(/^\s*([-*+]|\d+[.)])\s+/, '') : `${mark(i)} ${line.replace(/^\s*([-*+]|\d+[.)])\s+/, '')}`)).join('\n'), a, b);
  };
  return (
    <div className="ski-write">
      <div className="ski-write-tools" onMouseDown={(e) => e.preventDefault()}>
        <IconButton name="Bold" onClick={bold}><Bold /></IconButton>
        <IconButton name="Bullets" onClick={() => list(() => '-')}><List /></IconButton>
        <IconButton name="Numbers" onClick={() => list((i) => `${i + 1}.`)}><ListOrdered /></IconButton>
      </div>
      <Growing
        box={box} aria-label="Text" placeholder="Write here" {...typed}
        onFocus={onFocus}
        onBlur={() => { typed.onBlur(); onBlur(); }}
        onKeyDown={(e) => {
          const { selectionStart: a, selectionEnd: b, value: all } = e.currentTarget;
          if (e.key !== 'Enter' || e.shiftKey || e.metaKey || e.ctrlKey || e.nativeEvent.isComposing || a !== b) return;
          const next = nextLine(all.slice(0, a));
          if (!next) return;
          e.preventDefault();
          put(next.insert, a - next.cut, a);
        }}
      />
    </div>
  );
};

interface LinesProps {
  lines: string[];
  /** Typing in one box shares a key, so it is undone together. */
  write: (lines: string[], key?: string) => void;
  tick: number;
}

export const PictureCard: React.FC<LinesProps & { onReplace: () => void }> = ({ lines, write, tick, onReplace }) => {
  const picture = readPicture(lines[0]);
  return (
    <div className="ski-picture-card">
      <img src={pictureSource(picture.address)} alt="" onError={(e) => (e.currentTarget.dataset.gone = 'yes')} onLoad={(e) => delete e.currentTarget.dataset.gone} />
      <p className="ski-warning">This picture isn’t in the talk’s folder.</p>
      <div>
        <Field label="Description" hint="for people who can’t see it" value={picture.alt} tick={tick} write={(alt) => write([writePicture({ ...picture, alt })], 'alt')} />
        <p><button type="button" className="ski-button" onClick={onReplace}>Change picture</button> <small>{picture.address}</small></p>
      </div>
    </div>
  );
};

const OTHER = 'other';
const BY_NAME = LANGUAGES.map(({ id, name }) => ({ value: id, label: name })).sort((a, b) => a.label.localeCompare(b.label, 'en'));

export const CodeCard: React.FC<LinesProps & { closed: boolean; onClose: () => void }> = ({ lines, write, tick, closed, onClose }) => {
  const [, fence, info] = lines[0].match(/^([`~]+)\s*(.*)$/)!;
  const code = lines.slice(1, closed ? -1 : undefined).join('\n');
  const typed = useTyped(code, (words) => {
    const next = words.split('\n');
    // The marks around the code have to be longer than any inside it.
    const longest = Math.max(0, ...next.map((line) => line.match(/^\s*([`~]{3,})/)?.[1].length ?? 0));
    const marks = longest >= fence.length ? fence[0].repeat(longest + 1) : fence;
    write([lines[0].replace(fence, marks), ...next, marks === fence && closed ? lines.at(-1)! : marks], 'code');
  }, tick);
  const { language } = readCodeInfo(info);
  const known = languageOf(language)?.id;
  const setInfo = (words: string) => write([`${fence}${words.replace(/`/g, '').trim()}`, ...lines.slice(1)], 'language');
  return (
    <>
      {!closed && <p className="ski-warning">This code never ends, so it takes everything after it too. <button type="button" className="ski-button" onClick={onClose}>End it here</button></p>}
      <div className="ski-row">
      <Field
        label="Language" value={info} tick={tick} placeholder="kotlin" className="ski-short" autoCapitalize="off" autoCorrect="off"
        check={(words) => (words.trim().toLowerCase() === 'chart' ? 'For a chart, press Add and choose Chart.' : undefined)}
        write={setInfo}
      />
      <Choice
        label="Or choose" value={known ?? (language ? OTHER : '')} onChoose={(id) => setInfo(withLanguage(info, id))}
        options={[{ value: '', label: 'No colours' }, ...(language && !known ? [{ value: OTHER, label: language }] : []), ...BY_NAME]}
      />
      </div>
      <Growing className="ski-mono" aria-label="Code" spellCheck={false} autoCapitalize="off" autoCorrect="off" wrap="off" {...typed} />
    </>
  );
};

export const QrCard: React.FC<LinesProps> = ({ lines, write, tick }) => (
  <Field
    label="Address it opens" placeholder="example.com" inputMode="url" autoCapitalize="off" autoCorrect="off" tick={tick} value={lines[0].replace(/^\s*::\s*qr\s*/i, '')}
    write={(words) => write([`:: qr ${words.trim()}`.trimEnd()], 'qr')}
  />
);

/** A chart line that starts with one of its own words is a setting, not a bar. */
const reserved = (words: string) => (isSettingName(words.trim()) ? `“${words.trim()}” has another meaning in a chart. Use a different name.` : undefined);

export const DemoCard: React.FC<LinesProps & { demos: DemoRegistry; pieces: ComposePiece[] }> = ({ lines, write, demos, pieces }) => {
  const { name, show: asked, frame } = readDemo(lines[0].replace(/^\s*::\s*demo/i, ''));
  const names = Object.keys(demos);
  const pieceOf = (which: string) => pieces.find((one) => one.name === which);
  const piece = pieceOf(name);
  const missing = (one: ComposePiece | undefined, version: string) => [version === 'live' ? one?.interactive : version === 'clip' ? one?.video : undefined].find((has) => has?.available === false);
  // What shows when the line has no word for it.
  const usualFor = (one?: ComposePiece) => (missing(one, 'clip')?.chosen === false ? 'still' : 'clip');
  const show = asked ?? usualFor(piece);
  const save = (next: { show?: string; frame?: string }) => write([writeDemo({ name, show: asked, frame, ...next })]);
  const usual = piece?.fullScreen ? 'pixel-8' : NO_FRAME;
  const choose = (which: string) => {
    const next = pieceOf(which);
    write([next ? writeDemo({ name: which, show: !asked || missing(next, show) ? undefined : show, frame }) : writeDemo({ name: which })]);
  };
  return (
    <>
      <Choice
        label="Which demo" value={name}
        options={[...(names.includes(name) ? [] : [{ value: name, label: name ? `${name} (not found)` : 'Choose one' }]), ...names.map((value) => ({ value, label: value }))]}
        onChoose={choose}
      />
      {piece && (
        <>
          <Pick label="Version" value={show} options={VERSIONS.map((one) => ({ ...one, disabled: Boolean(missing(piece, one.value)) }))} onChoose={(how) => save({ show: how })} />
          {!missing(piece, show) && <p className="ski-quiet">{VERSIONS.find((one) => one.value === show)?.says}</p>}
          {VERSIONS.map(({ value, label }) => {
            const why = missing(piece, value);
            return why && <p key={value} className={show === value ? 'ski-warning' : 'ski-quiet'}>{label} is not available{why.reason ? `: ${why.reason}` : '.'}</p>;
          })}
          <Choice label="Phone around it" value={frame ?? usual} options={FRAMES} onChoose={(id) => save({ frame: id === usual ? undefined : id })} />
        </>
      )}
      {!names.length && <p className="ski-quiet">This talk has no demos yet.</p>}
    </>
  );
};

export const ChartCard: React.FC<LinesProps & { closed: boolean; onClose: () => void }> = ({ lines, write, tick, closed, onClose }) => {
  const inner = lines.slice(1, closed ? -1 : undefined);
  const save = (next: string[], key?: string) => write([lines[0], ...next, closed ? lines.at(-1)! : lines[0].match(/[`~]+/)![0]], key);
  const chart = readChart(inner);
  const result = parseChart(inner.join('\n'));
  const problem = 'problem' in result ? result.problem : result.warning?.problem;
  const typed = useTyped(inner.join('\n'), (words) => save(words.split('\n').map((line) => line.replace(/^\s*[`~]+/, '')), 'chart'), tick);
  const trouble = (
    <>
      {!closed && <p className="ski-warning">This chart never ends, so it takes everything after it too. <button type="button" className="ski-button" onClick={onClose}>End it here</button></p>}
      {problem && <p className="ski-warning" role="status">{problem}</p>}
    </>
  );
  if (!closed || !chart || !['bar', 'line', 'number'].includes(chart.type)) {
    return (
      <>
        {trouble}
        {closed && chart && <Pick label="Kind of chart" value={chart.type} options={CHARTS} onChoose={(type) => save(setType(inner, type as ChartType))} />}
        <Growing className="ski-mono" aria-label="Chart, as text" spellCheck={false} autoCapitalize="off" autoCorrect="off" {...typed} />
      </>
    );
  }
  const { type, settings, columns, rows } = chart;
  const setting = (key: 'title' | 'unit' | 'note', label: string, placeholder: string) => (
    <Field label={label} value={settings[key] ?? ''} placeholder={placeholder} tick={tick} write={(words) => save(setSetting(inner, key, words), key)} />
  );
  const value = rows.findIndex((row) => row.label.toLowerCase() === 'value');
  const one = type === 'line' ? 'point' : 'bar';
  const row = columns ? (type === 'line' ? 'line' : 'row') : one;
  const labels = columns ?? rows.map((it) => it.label);
  return (
    <div className="ski-chart-card">
      <Pick label="Kind of chart" value={type} options={CHARTS} onChoose={(next) => save(setType(inner, next as ChartType))} />
      <div className="ski-pair">{setting('title', 'Title', 'What it shows')}{setting('unit', 'Unit', 'ms, %, people')}</div>
      {type === 'number' ? (
        <Field label="Number" inputMode="decimal" className="ski-short" value={rows[value]?.cells[0] ?? ''} tick={tick} write={(words) => value >= 0 && save(setCell(inner, value, 0, words), 'value')} />
      ) : (
        <div className="ski-sideways">
          <table>
            {columns && (
              <thead><tr><th scope="col"><span className="ski-hidden">Name</span></th>
                {columns.map((column, c) => (
                  <th key={c} scope="col"><Field hideLabel label={`Label ${c + 1}`} value={column} tick={tick} write={(words) => save(setColumn(inner, c, words), `x${c}`)} />
                    {columns.length > (type === 'line' ? 2 : 1) && <IconButton name={`Delete ${column}`} onClick={() => save(removeColumn(inner, c))}><X /></IconButton>}</th>
                ))}
                <th><IconButton name={`Add a ${one}`} onClick={() => save(addColumn(inner))}><Plus /></IconButton></th></tr></thead>
            )}
            <tbody>
              {rows.map((it, r) => (
                <tr key={r}>
                  <th scope="row"><Field hideLabel label={`Name of ${row} ${r + 1}`} value={it.label} tick={tick} check={reserved} write={(words) => save(setLabel(inner, r, words), `label${r}`)} /></th>
                  {it.cells.map((cell, c) => (
                    <td key={c}><Field hideLabel inputMode="decimal" label={`${it.label}${columns ? `, ${columns[c] ?? c + 1}` : ''}`} value={cell} tick={tick} write={(words) => save(setCell(inner, r, c, words), `cell${r}-${c}`)} /></td>
                  ))}
                  <td><IconButton name={`Delete ${it.label}`} disabled={rows.length <= (type === 'line' && !columns ? 2 : 1)} onClick={() => save(removeRow(inner, r))}><X /></IconButton></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {type !== 'number' && (
        <div className="ski-row">
          <button type="button" className="ski-button" disabled={columns !== null && rows.length >= 4} onClick={() => save(addRow(inner))}><Plus />Add a {row}</button>
          {!columns && <button type="button" className="ski-button" onClick={() => save(toGroups(inner))}>Compare two or more</button>}
          {type === 'bar' && (
            <Choice
              label="Stands out" value={labels.find((label) => label.toLowerCase() === settings.highlight?.toLowerCase()) ?? ''}
              options={[{ value: '', label: 'None' }, ...labels.map((label) => ({ value: label, label }))]} onChoose={(label) => save(setSetting(inner, 'highlight', label))}
            />
          )}
        </div>
      )}
      {setting('note', 'Note', 'Who counted, and when')}
      {trouble}
    </div>
  );
};

export const KeptCard: React.FC<{ lines: string[]; onShow: () => void }> = ({ lines, onShow }) => (
  <>
    <pre>{lines.join('\n')}</pre>
    <p className="ski-quiet">Ski doesn’t show this on the slide. It stays in the file, untouched. <button type="button" className="ski-button" onClick={onShow}>Open in File</button></p>
  </>
);
