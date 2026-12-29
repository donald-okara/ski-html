// The lines inside a ```chart block, as a table. parseChart decides what they
// draw; this only finds the line to change.

export type ChartType = 'bar' | 'line' | 'number';
export const SETTINGS = ['type', 'title', 'unit', 'x', 'highlight', 'note'] as const;
export type Setting = (typeof SETTINGS)[number];

export interface ChartTable {
  type: string;
  settings: Partial<Record<Setting, string>>;
  /** The labels on the "x:" line. null when each row is one bar or point. */
  columns: string[] | null;
  rows: { label: string; cells: string[]; line: number }[];
}

const SETTING = /^\s*(type|title|unit|note|x|highlight)\s*:\s*/i;
/** A label like "Note" would be read as a setting. */
export const isSettingName = (label: string) => SETTING.test(`${label}:`);

/** null when a line makes no sense, so it has to be fixed as text. */
export const readChart = (lines: string[]): ChartTable | null => {
  const settings: ChartTable['settings'] = {};
  const rows: ChartTable['rows'] = [];
  for (const [line, words] of lines.entries()) {
    if (!words.trim()) continue;
    const setting = words.match(SETTING);
    if (setting) {
      settings[setting[1].toLowerCase() as Setting] = words.slice(setting[0].length).trim();
      continue;
    }
    const colon = words.lastIndexOf(':');
    if (!words.slice(0, Math.max(0, colon)).trim()) return null;
    rows.push({ label: words.slice(0, colon).trim(), cells: [words.slice(colon + 1).trim()], line });
  }
  const columns = settings.x === undefined ? null : settings.x.split(',').map((label) => label.trim()).filter(Boolean);
  if (columns) for (const row of rows) row.cells = row.cells[0].split(',').map((cell) => cell.trim());
  return { type: (settings.type ?? '').toLowerCase(), settings, columns, rows };
};

const clean = (words: string) => words.replace(/\s+/g, ' ').trim().replace(/^[`~]+\s*/, '');
const cell = (words: string) => clean(words).replace(/,/g, '');
const lineOf = (lines: string[], key: Setting) => lines.map((line) => line.match(SETTING)?.[1].toLowerCase()).lastIndexOf(key);
const replace = (lines: string[], at: number, next: string) => lines.map((line, i) => (i === at ? next : line));

/** Empty words take the line away. */
export const setSetting = (lines: string[], key: Setting, words: string): string[] => {
  const value = clean(words);
  const at = lineOf(lines, key);
  if (at >= 0) return value || key === 'x' ? replace(lines, at, `${lines[at].match(SETTING)![0]}${/:$/.test(lines[at]) ? ' ' : ''}${value}`) : lines.filter((_, i) => i !== at);
  if (!value) return lines;
  const before = SETTINGS.slice(0, SETTINGS.indexOf(key)).map((name) => lineOf(lines, name));
  const start = key === 'note' || key === 'highlight' ? lines.length : Math.max(-1, ...before) + 1;
  return [...lines.slice(0, start), `${key}: ${value}`, ...lines.slice(start)];
};

const writeRow = (lines: string[], row: ChartTable['rows'][number], change: Partial<{ label: string; cells: string[] }>) => {
  const old = lines[row.line];
  const colon = old.lastIndexOf(':');
  const label = change.label === undefined ? old.slice(0, colon) : change.label;
  const values = change.cells === undefined ? old.slice(colon + 1) : ` ${change.cells.join(', ')}`;
  return replace(lines, row.line, `${label}:${values}`);
};
const table = (lines: string[]) => readChart(lines)!;

export const setCell = (lines: string[], row: number, column: number, words: string) => {
  const it = table(lines).rows[row];
  return writeRow(lines, it, { cells: it.cells.map((old, i) => (i === column ? cell(words) : old)) });
};
export const setLabel = (lines: string[], row: number, words: string): string[] => {
  const label = clean(words);
  const { rows, settings, columns } = table(lines);
  if (!label || isSettingName(label)) return lines;
  const next = writeRow(lines, rows[row], { label });
  const lit = !columns && settings.highlight?.toLowerCase() === rows[row].label.toLowerCase();
  return lit ? setSetting(next, 'highlight', label) : next;
};
export const setColumn = (lines: string[], column: number, words: string) => {
  const { columns, settings } = table(lines);
  const label = cell(words);
  if (!columns || !label) return lines;
  const next = setSetting(lines, 'x', columns.map((old, i) => (i === column ? label : old)).join(', '));
  return settings.highlight && settings.highlight.toLowerCase() === columns[column].toLowerCase() ? setSetting(next, 'highlight', label) : next;
};
export const addRow = (lines: string[]) => {
  const { type, columns, rows } = table(lines);
  const label = `${columns ? 'Row' : type === 'line' ? 'Point' : 'Bar'} ${rows.length + 1}`;
  const at = (rows.at(-1)?.line ?? lines.map((line) => line.trim() !== '').lastIndexOf(true)) + 1;
  return [...lines.slice(0, at), `${label}: ${(columns ?? ['']).map(() => '0').join(', ')}`, ...lines.slice(at)];
};
export const removeRow = (lines: string[], row: number) => {
  const { rows, columns, settings } = table(lines);
  const next = lines.filter((_, i) => i !== rows[row].line);
  return !columns && settings.highlight?.toLowerCase() === rows[row].label.toLowerCase() ? setSetting(next, 'highlight', '') : next;
};
export const addColumn = (lines: string[]) => {
  const { columns, rows } = table(lines);
  const next = setSetting(lines, 'x', [...columns!, String(columns!.length + 1)].join(', '));
  return rows.reduce((all, row) => writeRow(all, row, { cells: [...row.cells, '0'] }), next);
};
export const removeColumn = (lines: string[], column: number) => {
  const { columns, rows, settings } = table(lines);
  const next = rows.reduce((all, row) => writeRow(all, row, { cells: row.cells.filter((_, i) => i !== column) }), setSetting(lines, 'x', columns!.filter((_, i) => i !== column).join(', ')));
  return settings.highlight?.toLowerCase() === columns![column].toLowerCase() ? setSetting(next, 'highlight', '') : next;
};
/** One row per bar becomes one column per bar, so a second row can be compared. */
export const toGroups = (lines: string[]) => {
  const { rows, settings, columns } = table(lines);
  if (columns || !rows.length) return lines;
  const at = rows[0].line;
  const name = settings.title && !isSettingName(settings.title) ? cell(settings.title) : 'Value';
  const rest = lines.filter((_, i) => !rows.some((row) => row.line === i));
  return [...rest.slice(0, at), `x: ${rows.map((row) => cell(row.label)).join(', ')}`, `${name}: ${rows.map((row) => cell(row.cells[0])).join(', ')}`, ...rest.slice(at)];
};

export const setType = (lines: string[], type: ChartType): string[] => {
  let next = setSetting(lines, 'type', type);
  const now = readChart(next);
  if (!now) return next;
  if (type !== 'bar') next = setSetting(next, 'highlight', '');
  const value = now.rows.findIndex((row) => row.label.toLowerCase() === 'value');
  if (type === 'number') {
    if (value >= 0) return next;
    const at = lineOf(next, 'type') + 1;
    return [...next.slice(0, at), `value: ${now.rows[0]?.cells[0] || '0'}`, ...next.slice(at)];
  }
  if (now.type !== type || now.columns) return next;
  // The big number was one row of its own.
  if (value >= 0 && now.rows.length > 1 && (readChart(lines)?.type === 'number')) next = removeRow(next, value);
  while (readChart(next)!.rows.length < 2) next = addRow(next);
  return next;
};
