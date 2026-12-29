import React, { useState } from 'react';
import { FolderDown } from 'lucide-react';
import { Dialog } from '../controls';

interface Props {
  slides: number;
  hasDemos: boolean;
  online: string[];
  folder: string;
  make: (withNotes: boolean) => Promise<{ folder: string; missing: string[] }>;
  onClose: () => void;
}

export const OfflineCopy: React.FC<Props> = ({ slides, hasDemos, online, folder, make, onClose }) => {
  const [notes, setNotes] = useState(false);
  const [done, setDone] = useState<{ folder?: string; missing?: string[]; problem?: string; busy?: boolean }>({});
  const run = async () => {
    setDone({ busy: true });
    try {
      setDone(await make(notes));
    } catch (error) {
      setDone({ problem: error instanceof Error ? error.message : String(error) });
    }
  };
  return (
    <Dialog title="Offline copy" onClose={onClose}>
      <p>A folder that opens with a double-click and needs no internet. Put it on a USB stick as your backup.</p>
      <ul>
        <li>{slides === 1 ? 'One slide' : `${slides} slides`}, with fonts and pictures.</li>
        {hasDemos && <li>Demos play as clips. Live ones can’t run from a double-clicked file.</li>}
        {online.length > 0 && <li>{online.length === 1 ? 'One picture is' : `${online.length} pictures are`} on the web, so {online.length === 1 ? 'it isn’t' : 'they aren’t'} copied. Add {online.length === 1 ? 'it' : 'them'} to the talk as a file first.</li>}
      </ul>
      <label className="ski-check"><input type="checkbox" checked={notes} onChange={(e) => setNotes(e.target.checked)} /> Put my notes in too</label>
      <p className="ski-quiet">{notes ? 'Anyone with the folder can read your notes.' : 'Without your notes, it is safe to hand over.'}</p>
      {done.folder && (
        <p role="status"><b>Ready.</b> It is in this talk’s folder, as {folder}/{done.folder}. Double-click index.html in it.{done.missing!.length > 0 && ` Not included: ${done.missing!.join(', ')}.`}</p>
      )}
      {done.problem && <p role="alert" className="ski-warning">{done.problem}</p>}
      <footer>
        <button type="button" className="ski-button" onClick={onClose}>Close</button>
        <button type="button" className="ski-button ski-main" disabled={done.busy} onClick={() => void run()}><FolderDown />{done.busy ? 'Copying…' : 'Make the copy'}</button>
      </footer>
    </Dialog>
  );
};
