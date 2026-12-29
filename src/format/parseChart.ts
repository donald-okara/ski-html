import type { ChartSeries, ChartSpec } from './types';

// Reads the inside of a ```chart block. One "key: value" per line; see
// REFERENCE.md. Never throws: a mistake comes back as a sentence
// the writer can act on, plus which line of the block it is about.

export interface ChartProblem {
  problem: string;
  offset: number;
}
/** A warning means the chart still draws, without the part it is about. */
export type ChartResult = { chart: ChartSpec; warning?: ChartProblem } | ChartProblem;

const SETTING = /^(type|title|unit|note|x|highlight)\s*:(.*)$/i;
export const MAX_SERIES = 4;

const toNumber = (raw: string): number | null => {
  const text = raw.trim();
  if (/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) return Number(text.replace(/,/g, ''));
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(text) ? Number(text) : null;
};

const notANumber = (raw: string) =>
  raw.trim()
    ? `"${raw.trim()}" is not a plain number. Write only the number, and put ms, % and so on in a "unit:" line.`
    : 'A number is missing after the colon.';

export const parseChart = (source: string): ChartResult => {
  const settings: Record<string, string> = {};
  let highlightOffset = 0;
  const rows: { label: string; raw: string; offset: number }[] = [];

  const lines = source.split('\n');
  for (let offset = 0; offset < lines.length; offset++) {
    const line = lines[offset].trim();
    if (!line) continue;
    const setting = line.match(SETTING);
    if (setting) {
      settings[setting[1].toLowerCase()] = setting[2].trim();
      if (setting[1].toLowerCase() === 'highlight') highlightOffset = offset;
      continue;
    }
    // Split at the last colon, so labels like "16:9" work.
    const colon = line.lastIndexOf(':');
    if (colon < 1) return { problem: `"${line}" needs a colon, like "Before: 18".`, offset };
    rows.push({ label: line.slice(0, colon).trim(), raw: line.slice(colon + 1), offset });
  }

  const type = (settings.type ?? '').toLowerCase();
  const title = settings.title ?? '';
  const unit = settings.unit ?? '';
  const note = settings.note ?? '';
  const wanted = settings.highlight ?? '';
  const onlyBars = wanted ? { problem: '"highlight:" only works in bar charts, so it is ignored here.', offset: highlightOffset } : undefined;

  if (!type) return { problem: 'Say what kind of chart this is: "type: bar", "type: line" or "type: number".', offset: 0 };

  if (type === 'number') {
    const row = rows.find((r) => r.label.toLowerCase() === 'value');
    if (!row) return { problem: 'A big number needs a "value:" line, like "value: 42".', offset: 0 };
    const value = toNumber(row.raw);
    if (value === null) return { problem: notANumber(row.raw), offset: row.offset };
    return { chart: { type, title, unit, note, value }, warning: onlyBars };
  }

  if (type !== 'bar' && type !== 'line') {
    return { problem: `"${settings.type}" is not a chart type. Use bar, line or number.`, offset: 0 };
  }
  if (rows.length === 0) return { problem: 'Add at least one value, like "Before: 18".', offset: 0 };

  let labels: string[];
  let series: ChartSeries[];

  if (settings.x !== undefined) {
    labels = settings.x.split(',').map((label) => label.trim()).filter(Boolean);
    series = [];
    for (const row of rows) {
      const parts = row.raw.split(',');
      const values: number[] = [];
      for (const part of parts) {
        const value = toNumber(part);
        if (value === null) return { problem: notANumber(part), offset: row.offset };
        values.push(value);
      }
      if (values.length !== labels.length) {
        return {
          problem: `"x:" has ${labels.length} labels but "${row.label}" has ${values.length} numbers. They need to match.`,
          offset: row.offset,
        };
      }
      series.push({ name: row.label, values });
    }
    if (series.length > MAX_SERIES) {
      return { problem: 'Use four rows at most, so the colours stay easy to tell apart.', offset: rows[MAX_SERIES].offset };
    }
  } else {
    labels = rows.map((row) => row.label);
    const values: number[] = [];
    for (const row of rows) {
      const value = toNumber(row.raw);
      if (value === null) return { problem: notANumber(row.raw), offset: row.offset };
      values.push(value);
    }
    series = [{ name: title || 'Value', values }];
  }

  if (type === 'line' && labels.length < 2) {
    return { problem: 'A line needs at least two points.', offset: 0 };
  }
  if (type === 'line' || !wanted) return { chart: { type, title, unit, note, labels, series, highlight: null }, warning: onlyBars };

  const found = labels.findIndex((label) => label.toLowerCase() === wanted.toLowerCase());
  return {
    chart: { type, title, unit, note, labels, series, highlight: found < 0 ? null : found },
    warning: found < 0 ? { problem: `There is no bar called "${wanted}" to highlight. Choose one of: ${labels.join(', ')}.`, offset: highlightOffset } : undefined,
  };
};
