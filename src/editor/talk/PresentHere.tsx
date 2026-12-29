import React from 'react';
import { NotebookText, Presentation } from 'lucide-react';
import { Dialog } from '../controls';
import type { Windows } from './present';

/** Asks which window to open, where only one can be seen at a time. */
export const PresentHere: React.FC<{ onChoose: (windows: Windows) => void; onClose: () => void }> = ({ onChoose, onClose }) => (
  <Dialog title="Present" onClose={onClose}>
    <p>There is room for one window here. Which one do you want?</p>
    <div className="ski-present-here">
      <button type="button" className="ski-button ski-main" onClick={() => onChoose('slides')}><Presentation />The slides</button>
      <p className="ski-quiet">For people to watch. Tap to go on, swipe right to go back, and swipe down for more buttons.</p>
      <button type="button" className="ski-button" onClick={() => onChoose('notes')}><NotebookText />My notes</button>
      <p className="ski-quiet">For you: notes, the clock and the slide. It doesn’t move slides on another device.</p>
    </div>
    <footer><button type="button" className="ski-button" onClick={onClose}>Close</button></footer>
  </Dialog>
);
