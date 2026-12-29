import { marked, type Token, type Tokens } from 'marked';

export interface NotePicture {
  src: string;
  alt: string;
}
export type NotePart = string | NotePicture;

const attribute = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))?.slice(1).find((value) => value !== undefined) ?? '';

/** The speaker's notes as they were written, with each picture taken out of the words. */
export const noteParts = (notes: string): NotePart[] => {
  const parts: NotePart[] = [];
  const definitions: string[] = [];
  let byName = false;
  let at = 0;
  const words = (text: string) => text && parts.push(text);
  /** Moves past a piece of the text. Pictures in it replace it, and without any it stays. */
  const pass = (raw: string, pictures: NotePicture[]) => {
    const start = notes.indexOf(raw, at);
    if (start < 0) return;
    if (pictures.length) {
      words(notes.slice(at, start));
      parts.push(...pictures);
      at = start + raw.length;
    } else {
      const kept = notes.slice(at, start + raw.length);
      at = start + raw.length;
      words(kept);
    }
  };
  const inLink = new Set<Token>();
  const picture = ({ href, text }: Tokens.Image): NotePicture => ({ src: href, alt: text });
  marked.walkTokens(marked.lexer(notes), (token) => {
    if (inLink.has(token)) return;
    if (token.type === 'link') {
      const pictures = (token.tokens ?? []).filter((one): one is Tokens.Image => one.type === 'image');
      if (!pictures.length) return;
      pictures.forEach((one) => inLink.add(one));
      pass(token.raw, pictures.map(picture));
    } else if (token.type === 'image') {
      if (!token.raw.includes('](')) byName = true;
      pass(token.raw, [picture(token as Tokens.Image)]);
    } else if (token.type === 'html') {
      for (const [tag] of token.raw.matchAll(/<img\s[^>]*>/gi)) pass(tag, [{ src: attribute(tag, 'src'), alt: attribute(tag, 'alt') }]);
    } else if (token.type === 'code' || token.type === 'codespan') pass(token.raw, []);
    else if (token.type === 'def') definitions.push(token.raw.trim());
  });
  words(notes.slice(at));

  // Words next to each other are one piece. A picture's address, kept on a line of its own, isn't for reading.
  const joined: NotePart[] = [];
  for (const part of parts) {
    const last = joined.length - 1;
    if (typeof part === 'string' && typeof joined[last] === 'string') joined[last] += part;
    else joined.push(part);
  }
  if (!byName) return joined;
  return joined.map((part) => (typeof part === 'string' ? definitions.reduce((text, line) => text.replace(line, ''), part) : part)).filter((part) => part !== '');
};
