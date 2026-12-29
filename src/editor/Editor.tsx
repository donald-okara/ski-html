import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, CircleAlert, LoaderCircle, Redo2, Undo2 } from 'lucide-react';
import { useSki, type DemoRegistry } from '../context';
import { makeApi, type EditorData } from './api';
import { IconButton, Pick } from './controls';
import { makeDrafts } from './drafts';
import { add, begin, redo, undo, type History } from './history';
import { actionFor } from './keys';
import { useRoom } from './layout';
import { lookFor } from './look';
import { Manual } from './manual/Manual';
import type { Part } from './manual/read';
import { changed } from './text/lines';
import { makeSaver, recover, type SaverState } from './saving';
import { Versions } from './Versions';
import { VIEWS } from './views';

const CHECK = 1500;
const isTyping = (target: EventTarget | null) => target instanceof Element && Boolean(target.closest('input:not([type=file]), textarea, select, [contenteditable]'));

/** The file, undo, saving and the views. Each view only turns one text into another. */
export const Editor: React.FC<{ data: EditorData; demos: DemoRegistry; manual: (look?: string, who?: string) => Part[] }> = ({ data, demos, manual }) => {
  const [history, setHistory] = useState<History>(() => begin(data.text));
  const [tick, setTick] = useState(0);
  const [jump, setJump] = useState(0);
  const [state, setState] = useState<SaverState>({ status: 'saved' });
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState(VIEWS[0].id);
  const [help, setHelp] = useState(false);
  const [corner, setCorner] = useState<HTMLElement | null>(null);
  const room = useRoom();
  const adds = useRef<((example: string, where: 'slide' | 'things') => string) | null>(null);
  const ski = useSki();
  const look = useMemo(() => lookFor(history.now, ski), [history.now, ski]);
  const parts = useMemo(() => manual(look.choice?.id, look.cast.id), [manual, look.choice, look.cast.id]);
  const latest = useRef(history);
  latest.current = history;

  const api = useMemo(() => makeApi(data), [data]);
  const drafts = useMemo(() => makeDrafts(data.id), [data.id]);
  /** Shows a text that came from somewhere else. It can be undone like any change. */
  const take = useCallback((text: string) => {
    setHistory((h) => (latest.current = add(h, text, '', 0)));
    setTick((n) => n + 1);
  }, []);
  const saver = useMemo(
    () => makeSaver({
      disk: { text: data.version === null ? null : data.text, version: data.version }, api, drafts, onState: setState,
      onText: (text) => {
        take(text);
        setNotice('The file changed outside this page. You are looking at the new version. Undo goes back.');
      },
    }),
    [api, data, drafts, take]
  );

  const change = useCallback((text: string, key = '') => {
    const next = add(latest.current, text, key, Date.now());
    if (!key) setTick((n) => n + 1);
    if (next === latest.current) return;
    latest.current = next;
    setHistory(next);
    setNotice(null);
    saver.set(text);
  }, [saver]);
  const travel = useCallback((how: typeof undo) => {
    const next = how(latest.current);
    if (next === latest.current) return;
    latest.current = next;
    setHistory(next);
    setTick((n) => n + 1);
    setJump((n) => n + 1);
    setNotice(null);
    saver.set(next.now);
  }, [saver]);

  // --------------------------------------------------- Saving and coming back
  useEffect(() => {
    void drafts.left().then(({ drafts: left, forget }) => {
      const found = recover(left, { text: data.version === null ? null : data.text, version: data.version });
      // Asked for while loading, so nothing has been typed over it yet.
      if (found && latest.current.now === data.text) {
        take(found.text);
        if (found.conflict) saver.startConflict(found.text);
        else {
          saver.set(found.text);
          setNotice('Ski closed before your last changes were saved. They are back. Undo takes them away again.');
        }
      }
      forget();
    });
  }, [data, drafts, saver, take]);
  useEffect(() => {
    const look = setInterval(() => void saver.check(), CHECK);
    const now = () => document.visibilityState === 'visible' && void saver.check();
    const leave = () => {
      const left = saver.unsaved();
      if (left) api.lastSave(left.text, left.base);
    };
    document.addEventListener('visibilitychange', now);
    window.addEventListener('pagehide', leave);
    return () => {
      clearInterval(look);
      document.removeEventListener('visibilitychange', now);
      window.removeEventListener('pagehide', leave);
    };
  }, [api, saver]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = actionFor(e, { typing: isTyping(e.target), inList: false });
      if (action !== 'undo' && action !== 'redo' && action !== 'save' && action !== 'help') return;
      // A box that covers the page keeps its keys.
      if (action === 'help' && document.querySelector('dialog[open]')) return;
      e.preventDefault();
      if (action === 'help') setHelp((open) => !open);
      else if (action === 'save') void saver.flush();
      else travel(action === 'undo' ? undo : redo);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [saver, travel]);

  const choose = (which: 'mine' | 'theirs') => {
    // Both stay in undo, whichever is chosen.
    const mine = latest.current.now;
    if (which === 'mine' && state.theirs !== undefined) {
      take(state.theirs);
      take(mine);
    }
    setNotice(which === 'mine' ? 'Your version is saved. Undo shows the other one.' : null);
    void saver.choose(which);
  };

  const { View } = VIEWS.find((one) => one.id === view)!;
  useEffect(() => {
    document.title = `${data.title} · Ski`;
  }, [data.title]);

  return (
    <div
      className="ski ski-edit" data-layout={room.layout} data-touch={room.touch || undefined} data-small={room.small || undefined} data-keyboard={room.keyboard || undefined}
      style={room.layout === 'wide' ? undefined : { top: room.top, height: room.height, '--ski-room': `${room.height}px` } as React.CSSProperties}
    >
      <header className="ski-edit-head">
        <b>Ski</b>
        {VIEWS.length > 1 && <Pick label="What to make" value={view} options={VIEWS.map(({ id, name }) => ({ value: id, label: name }))} onChoose={setView} />}
        <span className="ski-edit-file" title={`${data.folder}/${data.file}`}>{data.folder}/{data.file}</span>
        <Saved state={state} />
        <span className="ski-space" />
        <IconButton name="Undo" onClick={() => travel(undo)} disabled={!history.past.length}><Undo2 /></IconButton>
        <IconButton name="Redo" onClick={() => travel(redo)} disabled={!history.future.length}><Redo2 /></IconButton>
        {data.versions && <Versions api={api} saver={saver} short={room.layout !== 'wide'} />}
        {!room.small && <button type="button" className="ski-button" aria-expanded={help} title="The manual (?)" onClick={() => setHelp(!help)}><BookOpen />Help</button>}
        {room.layout !== 'wide' && <span className="ski-edit-corner" ref={setCorner} />}
      </header>
      {(state.status === 'conflict' || state.status === 'gone') && <Conflict state={state} mine={history.now} onChoose={choose} />}
      {state.status === 'offline' && (
        <div className="ski-edit-notice" data-bad role="alert">
          <p><b>Ski has stopped, so nothing is being saved to the file.</b> Your words are safe in this browser. Start it again with <code>ski edit</code> on this talk, at the same address, and this page carries on by itself.</p>
        </div>
      )}
      {state.status === 'problem' && <div className="ski-edit-notice" data-bad role="alert"><p><b>Not saved.</b> {state.problem}</p></div>}
      {notice && state.status !== 'conflict' && (
        <div className="ski-edit-notice" role="status"><p>{notice}</p><button type="button" className="ski-button" onClick={() => setNotice(null)}>OK</button></div>
      )}
      <div className="ski-edit-body" data-help={help || undefined}>
        {/* On a phone the manual covers the work, which stays as it was underneath. */}
        <div className="ski-edit-view" inert={help && room.small}>
          <View
            text={history.now} change={change} tick={tick} jump={jump} flush={saver.flush} adds={adds} look={look} data={data} api={api} demos={demos}
            room={room} corner={corner} onHelp={() => setHelp(true)}
          />
        </div>
        {help && <Manual parts={parts} theme={look.theme} onClose={() => setHelp(false)} onAdd={(example, where) => adds.current?.(example, where) ?? ''} />}
      </div>
    </div>
  );
};

const Saved: React.FC<{ state: SaverState }> = ({ state: { status } }) => (
  <span className="ski-edit-saved" role="status" data-status={status}>
    {status === 'saved' ? <><Check />Saved</> : status === 'saving' ? <><LoaderCircle />Saving…</> : <><CircleAlert />Not saved</>}
  </span>
);

/** Two versions of the file. Shows where they first differ, so the choice isn't blind. */
const Conflict: React.FC<{ state: SaverState; mine: string; onChoose: (which: 'mine' | 'theirs') => void }> = ({ state, mine, onChoose }) => {
  const [a, b] = [mine.split(/\r\n|\r|\n/), (state.theirs ?? '').split(/\r\n|\r|\n/)];
  const { start, was, now } = changed(a, b);
  const part = (lines: string[], count: number) => (count ? `${lines.slice(start, start + Math.min(count, 6)).join('\n')}${count > 6 ? `\n… and ${count - 6} more lines` : ''}` : '(nothing here)');
  if (state.status === 'gone') {
    return (
      <div className="ski-edit-notice" data-bad role="alert">
        <p><b>The file is gone from its folder.</b> It may have been moved, renamed or deleted. Your words are still here.</p>
        <button type="button" className="ski-button" onClick={() => onChoose('mine')}>Put it back</button>
      </div>
    );
  }
  return (
    <div className="ski-edit-notice" data-bad role="alert">
      <p><b>This file was also changed somewhere else.</b> Nothing is saved until you choose. Undo brings back the one you don’t.</p>
      <div className="ski-edit-two">
        <section><h3>Yours, from line {start + 1}</h3><pre>{part(a, was)}</pre><button type="button" className="ski-button" onClick={() => onChoose('mine')}>Keep mine</button></section>
        <section><h3>In the file, from line {start + 1}</h3><pre>{part(b, now)}</pre><button type="button" className="ski-button" onClick={() => onChoose('theirs')}>Use the file’s</button></section>
      </div>
    </div>
  );
};
