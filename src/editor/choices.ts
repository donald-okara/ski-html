import type { ChartType } from './text/chart';
import type { ItemKind } from './text/outline';
import { NO_FRAME, PHONES } from '../format/demoLine.mjs';

// What the editor offers, in the order it offers it. The manual lists the same.

export const CHARTS: { value: ChartType; label: string; says: string }[] = [
  { value: 'bar', label: 'Bars', says: 'To compare a few things' },
  { value: 'line', label: 'Line', says: 'To show how something changes over time' },
  { value: 'number', label: 'Big number', says: 'For one number people should remember' },
];

export const VERSIONS = [
  { value: 'clip', label: 'Clip', says: 'A silent video. It plays the same every time.' },
  { value: 'live', label: 'Live', says: 'The real app. If it fails on the day, the clip plays instead.' },
  { value: 'still', label: 'Still', says: 'Only the picture.' },
];

/** How a slide can come in. */
export const TRANSITIONS = [
  { value: 'none', label: 'None', says: 'The slide is there at once.' },
  { value: 'fade', label: 'Fade', says: 'One slide fades into the next.' },
  { value: 'slide', label: 'Slide', says: 'The next one comes from the right, and from the left when you go back.' },
  { value: 'morph', label: 'Morph', says: 'What is on both slides moves to its new place. The rest fades.' },
];

/** The phones a demo can have around it. */
export const FRAMES = [...PHONES.map(({ id, name }) => ({ value: id as string, label: name })), { value: NO_FRAME as string, label: 'No phone' }];

/** What + Add offers. */
export const ADDS: { name: string; kind: ItemKind; lines?: string[] }[] = [
  { name: 'Text', kind: 'text' },
  { name: 'Bullets', kind: 'text', lines: ['- One thing', '- Another'] },
  { name: 'Picture', kind: 'picture' },
  { name: 'Chart', kind: 'chart', lines: ['```chart', 'type: bar', 'title: What this shows', 'Before: 42', 'After: 7', '```'] },
  { name: 'Code', kind: 'code', lines: ['```', 'Your code', '```'] },
  { name: 'Demo', kind: 'demo' },
  { name: 'QR code', kind: 'qr', lines: [':: qr example.com'] },
];
