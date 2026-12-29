import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Theme } from '../theme';

// What `ski check-theme` asks a theme. The colours themselves are in its stylesheet.

export interface ThemeFacts {
  id?: string;
  base?: string;
  name?: string;
  dark: boolean;
  light: boolean;
  accents: string[];
  /** The colours of the chart's series, in order. Missing ones are Ski's plain ones. */
  series: string[];
  /** The bar that stands out and the others. A paint such as a gradient gives all its colours. */
  highlight: string[];
  quiet: string[];
  /** True when code goes in a box of the theme's own, where lines can stand out. */
  box: boolean;
  character?: string;
}

/** The colours in a paint: itself, or the stops of a gradient that the theme draws. */
const coloursIn = (paint: string | undefined, drawn: string): string[] => {
  const id = paint?.match(/^url\(["']?#([^"')]+)["']?\)$/)?.[1];
  if (!id) return paint ? [paint] : [];
  const gradient = drawn.match(new RegExp(`<(\\w+Gradient)[^>]*\\bid="${id.replace(/[^\w-]/g, '\\$&')}"[\\s\\S]*?</\\1>`))?.[0] ?? '';
  const stops = [...gradient.matchAll(/stop-color[:=]\s*"?([^;">]+)/g)].map(([, colour]) => colour.trim());
  return stops.length ? stops : [paint!];
};

export const themeFacts = (theme: Theme | undefined): ThemeFacts | null => {
  if (!theme || typeof theme !== 'object') return null;
  const { chart = {} } = theme;
  let drawn = '';
  try {
    drawn = chart.Defs ? renderToStaticMarkup(<svg><chart.Defs /></svg>) : '';
  } catch {
    // The slide leaves a broken part out too. Its paint is then one that can't be worked out.
  }
  return {
    id: theme.id, base: theme.base, name: theme.name, dark: Boolean(theme.dark), light: Boolean(theme.light),
    accents: theme.accents ?? [], series: chart.series ?? [], highlight: coloursIn(chart.highlight, drawn), quiet: coloursIn(chart.quiet, drawn),
    box: Boolean(theme.parts?.Box), character: theme.character?.id,
  };
};
