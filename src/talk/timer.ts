// The talk's clock. Times are milliseconds. Both windows are on one computer,
// so a start time means the same in each, and survives a reload.

export interface Timer {
  /** When it last started, or null while it is not running. */
  startedAt: number | null;
  /** Time from before that. */
  banked: number;
  /** Added to the talk's length with ] and [. */
  extra: number;
}

const MINUTE = 60_000;
export const fresh: Timer = { startedAt: null, banked: 0, extra: 0 };

export const elapsed = (timer: Timer, now: number) => timer.banked + (timer.startedAt === null ? 0 : Math.max(0, now - timer.startedAt));

export const toggle = (timer: Timer, now: number): Timer =>
  timer.startedAt === null ? { ...timer, startedAt: now } : { ...timer, startedAt: null, banked: elapsed(timer, now) };

/** Used by the first move of a talk. Leaves a timer alone once it has been used. */
export const start = (timer: Timer, now: number): Timer => (timer.startedAt === null && timer.banked === 0 ? { ...timer, startedAt: now } : timer);

/** How long the talk may take, or null when nobody has said. */
export const totalTime = (timer: Timer, planned: number | undefined): number | null =>
  planned === undefined ? timer.extra || null : planned + timer.extra;

export const addMinute = (timer: Timer, by: 1 | -1, planned: number | undefined, now: number): Timer => {
  const used = elapsed(timer, now);
  const total = totalTime(timer, planned);
  if (total === null) return by > 0 ? { ...timer, extra: Math.ceil(used / MINUTE) * MINUTE + MINUTE } : timer;
  const wanted = by > 0 ? total + MINUTE : Math.max(Math.min(used, total), total - MINUTE, planned === undefined ? 1 : 0);
  return { ...timer, extra: wanted - (planned ?? 0) };
};

export type Mood = 'fine' | 'soon' | 'over';
export const mood = (used: number, total: number | null): Mood =>
  total === null ? 'fine' : used >= total ? 'over' : (total - used) * 3 <= total ? 'soon' : 'fine';

export const clockText = (ms: number): string => {
  const seconds = Math.floor(Math.abs(ms) / 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return `${ms < 0 && seconds > 0 ? '−' : ''}${h ? `${h}:${two(m)}` : m}:${two(s)}`;
};

export const readTimer = (saved: unknown): Timer => {
  const { startedAt, banked, extra } = (saved ?? {}) as Partial<Timer>;
  const ok = (startedAt === null || Number.isFinite(startedAt)) && Number.isFinite(banked) && Number.isFinite(extra);
  return ok ? { startedAt: startedAt!, banked: banked!, extra: extra! } : fresh;
};
