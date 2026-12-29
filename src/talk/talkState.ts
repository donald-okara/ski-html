import type { TalkWindow } from './keys';
import { fresh, readTimer, start, type Timer } from './timer';

// What the two windows of a talk share: where it is, the clock, and the board.

/** One line drawn on the board. */
export interface Stroke {
  id: string;
  /** Which pen, from 0. */
  pen: number;
  /** x, y, x, y… on a board of BOARD size. */
  points: number[];
}

export interface Board {
  open: boolean;
  /** Null follows the window it is shown in. */
  dark: boolean | null;
  /** Text size, 1 being normal. */
  size: number;
  text: string;
  strokes: Stroke[];
  /** What the last clear took away, so it can come back. */
  cleared: { text: string; strokes: Stroke[] } | null;
}

export interface TalkState {
  index: number;
  timer: Timer;
  zoom: number;
  /** True while the audience's screen is blank. */
  blank: boolean;
  /** Which windows are dark, in a theme with both looks. */
  dark: Record<TalkWindow, boolean>;
  board: Board;
}

/** What one window tells the other. `ink` adds to a line. */
export type Change = Partial<Omit<TalkState, 'board' | 'dark'>> & { board?: Partial<Board>; dark?: Partial<TalkState['dark']>; ink?: Stroke };

export const BOARD = { width: 1600, height: 900 };
export const PENS = 4;

export const begin: TalkState = {
  index: 0,
  timer: fresh,
  zoom: 1,
  blank: false,
  dark: { presenter: true, slides: false },
  board: { open: false, dark: null, size: 1, text: '', strokes: [], cleared: null },
};

export const apply = (state: TalkState, { board, dark, ink, ...rest }: Change): TalkState => {
  const next = { ...state, ...rest, board: { ...state.board, ...board }, dark: { ...state.dark, ...dark } };
  if (!ink) return next;
  const { strokes } = next.board;
  const at = strokes.findIndex((stroke) => stroke.id === ink.id);
  const joined = at < 0 ? [...strokes, ink] : strokes.map((stroke, i) => (i === at ? { ...stroke, points: [...stroke.points, ...ink.points] } : stroke));
  return { ...next, board: { ...next.board, strokes: joined } };
};

/** The change that goes to a step, or null when already there. */
export const move = (state: TalkState, to: number, count: number, now: number): Change | null => {
  const index = Math.max(0, Math.min(count - 1, to));
  if (index === state.index) return null;
  return { index, blank: false, timer: start(state.timer, now), board: { open: false } };
};

/** Light to dark or back, for one window. */
export const switchScheme = ({ dark }: TalkState, which: TalkWindow): Change => ({ dark: { [which]: !dark[which] } });

/** Back to the first slide with a clean board and a full clock. Each window keeps its look. */
export const startOver = ({ dark }: TalkState): Change => ({ ...begin, dark });

export const isBlank = (board: Board) => !board.text && board.strokes.length === 0;

export const clearBoard = ({ board }: TalkState): Change =>
  isBlank(board) ? {} : { board: { text: '', strokes: [], cleared: { text: board.text, strokes: board.strokes } } };

/** Takes back the last line, or the last clear. */
export const undo = ({ board }: TalkState): Change => {
  if (isBlank(board) && board.cleared) return { board: { ...board.cleared, cleared: null } };
  return board.strokes.length ? { board: { strokes: board.strokes.slice(0, -1) } } : {};
};

/** Steps the text size by a tenth. 0 goes back to normal. */
export const zoomBy = (zoom: number, by: -1 | 0 | 1) => (by === 0 ? 1 : Math.max(8, Math.min(16, Math.round(zoom * 10) + by)) / 10);

/** Long enough for a crash or a lunch break. After that it is another talk. */
export const KEEP = 12 * 60 * 60_000;

export const save = (state: TalkState, now: number) => JSON.stringify({ at: now, state });

const readStrokes = (saved: unknown): Stroke[] =>
  Array.isArray(saved)
    ? saved.filter((s) => typeof s?.id === 'string' && Number.isInteger(s.pen) && Array.isArray(s.points) && s.points.every(Number.isFinite))
    : [];

export const readState = (saved: string | null, count: number, now: number): TalkState => {
  try {
    const { at, state } = JSON.parse(saved ?? '');
    if (!state) return begin;
    const lookOf = (which: TalkWindow) => (typeof state.dark?.[which] === 'boolean' ? state.dark[which] : begin.dark[which]);
    const dark = { presenter: lookOf('presenter'), slides: lookOf('slides') };
    if (!(now - at < KEEP)) return { ...begin, dark };
    const { board = {} } = state;
    return {
      index: Number.isInteger(state.index) ? Math.max(0, Math.min(count - 1, state.index)) : 0,
      timer: readTimer(state.timer),
      zoom: Number.isFinite(state.zoom) ? zoomBy(state.zoom - 0.1, 1) : 1,
      blank: state.blank === true,
      dark,
      board: {
        open: board.open === true,
        dark: typeof board.dark === 'boolean' ? board.dark : null,
        size: Number.isFinite(board.size) ? Math.max(0.75, Math.min(1.75, board.size)) : 1,
        text: typeof board.text === 'string' ? board.text : '',
        strokes: readStrokes(board.strokes),
        cleared: board.cleared && typeof board.cleared.text === 'string' ? { text: board.cleared.text, strokes: readStrokes(board.cleared.strokes) } : null,
      },
    };
  } catch {
    return begin;
  }
};
