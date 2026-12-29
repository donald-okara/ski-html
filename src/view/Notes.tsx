import React, { useState } from 'react';
import { noteParts, type NotePart, type NotePicture } from '../format/noteParts';

/** A picture that can't be found is left out, with its description in its place. */
const Picture: React.FC<NotePicture> = ({ src, alt }) => {
  const [missing, setMissing] = useState(!src);
  if (missing) return alt ? <span className="ski-quiet ski-note-picture">{alt}</span> : null;
  return <img className="ski-note-picture" src={src} alt={alt} draggable={false} onError={() => setMissing(true)} />;
};

/** The speaker's own words, as written, with their pictures. */
export const Notes: React.FC<{ notes: string | NotePart[] }> = ({ notes }) => {
  const parts = typeof notes === 'string' ? noteParts(notes) : notes;
  return parts.map((part, i) => {
    if (typeof part !== 'string') return <Picture key={`${i} ${part.src}`} {...part} />;
    // A picture stands on its own line already.
    return <React.Fragment key={i}>{i > 0 ? part.replace(/^\n/, '') : part}</React.Fragment>;
  });
};
