import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Eye, History, Save, Undo2 } from 'lucide-react';
import type { EditorApi, HostAction, HostPanel, VersionList } from './api';
import { Dialog, Field, IconButton } from './controls';
import type { Saver } from './saving';

// Versions of the talk in git, and what the project adds to them. Everything
// but saving is asked about first, in a sentence that says what will happen.

type Question = Pick<HostAction, 'title' | 'says' | 'list' | 'after' | 'field' | 'yes'> & { run: (field: string) => Promise<string> };
interface Props {
  api: EditorApi;
  saver: Saver;
  /** Only a picture on the button. */
  short: boolean;
}

const day = (when: string) => new Date(when).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const HOW = { new: 'new', changed: 'changed', gone: 'deleted' };
const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

export const Versions: React.FC<Props> = ({ short, ...rest }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      {short ? <IconButton name="Versions" onClick={() => setOpen(true)}><History /></IconButton>
        : <button type="button" className="ski-button" onClick={() => setOpen(true)}><History />Versions</button>}
      {open && <Box {...rest} onClose={() => setOpen(false)} />}
    </>
  );
};

const Box: React.FC<Omit<Props, 'short'> & { onClose: () => void }> = ({ api, saver, onClose }) => {
  const [now, setNow] = useState<VersionList | null>(null);
  const [host, setHost] = useState<HostPanel | null>(null);
  const [message, setMessage] = useState('');
  const [question, setQuestion] = useState<Question | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ words: string; bad?: boolean } | null>(null);

  const look = useCallback(async () => {
    try {
      // What is on the screen, not what was there a moment ago.
      if (!(await saver.flush())) return setSaid({ words: 'Your last changes are not saved to the file yet. Close this and look at the message at the top.', bad: true });
      const list = await api.versions();
      setNow(list);
      if (list.host) setHost(await api.host());
    } catch (error) {
      setSaid({ words: reason(error), bad: true });
    }
  }, [api, saver]);
  useEffect(() => void look(), [look]);

  /** Does one thing, says how it went, and looks again. */
  const act = async (work: () => Promise<string>) => {
    setBusy(true);
    setSaid(null);
    try {
      if (!(await saver.flush())) throw new Error('Your last changes could not be saved to the file, so nothing was done.');
      const words = await work();
      setSaid({ words });
      setMessage('');
    } catch (error) {
      setSaid({ words: reason(error), bad: true });
    }
    setQuestion(null);
    await look();
    setBusy(false);
  };
  const save = () => act(async () => {
    const { saved } = await api.saveVersion(message);
    if (!saved) return 'Nothing changed since the last version, so there is no new one.';
    return `Saved.${saved.note ? ` ${saved.note}` : ''}`;
  });
  const askBack = ({ id, when, message: words }: VersionList['versions'][number]) => setQuestion({
    title: 'Bring back this version?', list: [`${day(when)}: ${words}`], yes: 'Bring it back',
    says: ['The talk goes back to how it was then, and that becomes a new version.', ...(now?.files.length ? ['Your changes since the last version are saved as a version first.'] : [])],
    after: ['No version is ever deleted, so you can come back to today’s.'],
    run: async () => {
      const { changed, note } = await api.bringBack(id);
      await saver.check();
      return `${changed ? 'It is back.' : 'The talk is already like that.'}${note ? ` ${note}` : ''}`;
    },
  });

  if (question) return <Ask key={question.title} question={question} busy={busy} onAnswer={(field) => void act(() => question.run(field))} onBack={() => setQuestion(null)} onClose={onClose} />;
  return (
    <Dialog key="versions" title="Versions" onClose={onClose}>
      {said && <p role={said.bad ? 'alert' : 'status'} className={`ski-versions-said${said.bad ? ' ski-warning' : ''}`}>{said.words}</p>}
      {!now ? !said && <p>Looking…</p> : (
        <>
          <p>Your changes are always saved to the file. A version is a copy of this talk you can come back to. It has this talk’s files and nothing else.</p>
          {now.stop ? <p className="ski-warning">{now.stop}</p> : (
            <form className="ski-versions-save" onSubmit={(e) => { e.preventDefault(); void save(); }}>
              {now.files.length ? (
                <>
                  <p><b>Since the last version:</b> {now.files.slice(0, 6).map(({ path, how }) => `${path} (${HOW[how]})`).join(', ')}{now.files.length > 6 && ` and ${now.files.length - 6} more`}</p>
                  <Field label="What changed" hint="if you like" value={message} write={setMessage} tick={0} maxLength={200} />
                </>
              ) : <p className="ski-quiet">Nothing changed since the last version.</p>}
              <footer>
                {now.branch && <span className="ski-quiet">Saved on this computer, on the branch {now.branch}.</span>}
                <button type="submit" className="ski-button ski-main" disabled={busy || !now.files.length}><Save />Save version</button>
              </footer>
            </form>
          )}
          {now.host && (
            <section className="ski-versions-host" aria-labelledby="ski-host">
              <h3 id="ski-host">{now.host}</h3>
              {!host ? <p className="ski-quiet">Looking…</p> : (
                <>
                  {host.says.map((words) => <p key={words}>{words}</p>)}
                  {host.warning && <p className="ski-warning">{host.warning}</p>}
                  {host.links?.map(({ name, href }) => <p key={href}><a href={href} target="_blank" rel="noreferrer">{name} <ExternalLink aria-hidden="true" /></a></p>)}
                  <div className="ski-row">
                    {host.actions.map((action) => (
                      <button key={action.id} type="button" className={`ski-button${action.main ? ' ski-main' : ''}`} disabled={busy}
                        onClick={() => setQuestion({ ...action, run: async (field) => (await api.runHost(action.id, { seal: action.seal, field })).says })}>{action.name}</button>
                    ))}
                  </div>
                </>
              )}
            </section>
          )}
          <section aria-labelledby="ski-earlier">
            <h3 id="ski-earlier">Earlier versions</h3>
            {!now.versions.length && <p className="ski-quiet">None yet.</p>}
            <ol className="ski-versions">
              {now.versions.map((one, i) => (
                <li key={one.id}>
                  <span><b>{one.message}</b><small>{day(one.when)}{i === 0 && ', the last one'}</small></span>
                  <a className="ski-button" href={`/version/${one.id}/?notes`} target="_blank" rel="noreferrer" aria-label={`Look at “${one.message}”`}><Eye />Look</a>
                  <button type="button" className="ski-button" disabled={busy || Boolean(now.stop) || (i === 0 && !now.files.length)} aria-label={`Bring back “${one.message}”`} onClick={() => askBack(one)}><Undo2 />Bring back</button>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
      <footer><button type="button" className="ski-button" onClick={onClose}>Close</button></footer>
    </Dialog>
  );
};

const Ask: React.FC<{ question: Question; busy: boolean; onAnswer: (field: string) => void; onBack: () => void; onClose: () => void }> = ({ question, busy, onAnswer, onBack, onClose }) => {
  const { title, says, list, after, field, yes } = question;
  const [value, setValue] = useState(field?.value ?? '');
  return (
    <Dialog title={title} onClose={onClose}>
      {says.map((words) => <p key={words}>{words}</p>)}
      {list && <ul>{list.map((words) => <li key={words}>{words}</li>)}</ul>}
      {after?.map((words) => <p key={words}>{words}</p>)}
      {field && <Field label={field.label} hint={field.hint} value={value} write={setValue} tick={0} maxLength={200} />}
      <footer>
        <button type="button" className="ski-button" onClick={onBack} disabled={busy}>Cancel</button>
        <button type="button" className="ski-button ski-main" disabled={busy} onClick={() => onAnswer(value)}>{busy ? 'Working…' : yes}</button>
      </footer>
    </Dialog>
  );
};
