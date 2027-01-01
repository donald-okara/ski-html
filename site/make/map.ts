// Which page of the site each section of the docs goes to. CONTENT.md and the links between pages all
// come from this list. The build warns about a section that is in the docs and not in here, so a new one can't be forgotten.

import { has, sectionsOf } from './docs';

export interface From { file: string; title: string; /** What the site leaves out of it for now, and why. */ hold?: string }
export interface Guide { id: string; title: string; says: string; /** What a reader can look at or try there. */ live: string; from: From[] }

const from = (file: string, ...titles: (string | Omit<From, 'file'>)[]): From[] => titles.map((one) => ({ file, ...(typeof one === 'string' ? { title: one } : one) }));

const M = 'MANUAL.md', R = 'README.md', F = 'REFERENCE.md', T = 'THEMES.md', P = 'compose-plugin/README.md';

export const GUIDES: Guide[] = [
  { id: 'start', title: 'Getting started', says: 'From nothing to your first talk, one small step at a time.', live: 'Copy buttons, and what the terminal answers',
    from: [...from(R, 'Start', 'Write', 'Give the talk', 'Take it with you'), ...from(M, 'Your first talk')] },
  { id: 'write', title: 'Write a talk', says: 'Slides, steps, words, notes and time.', live: 'Every example is a box to type in, with its slide beside it',
    from: from(M, 'Slides', 'Steps', 'Text', 'Notes', 'Time', 'The text file') },
  { id: 'show', title: 'Charts, code, pictures and demos', says: 'Everything a slide can hold besides words.', live: 'Change a number and the bar moves. The QR code is drawn from the address you type',
    from: from(M, 'Charts', 'Code', 'Pictures', 'QR codes', 'Demos') },
  { id: 'editor', title: 'The editor', says: 'Where things are, saving, undo and versions.', live: 'A picture of the editor with five places to press',
    from: [...from(M, 'Around the editor', ...(has(M, 'A narrow window') ? ['A narrow window'] : []), 'Saving and undo', 'Versions'), ...from(R, 'Keep versions')] },
  { id: 'present', title: 'Give the talk', says: 'Two windows, your notes, a whiteboard and a copy to take with you.', live: 'The two windows, with Next, Back and a blank screen',
    from: from(M, 'Two windows and a projector', 'Notes and flashcards', 'Whiteboard', 'Light and dark', 'Offline copy') },
  { id: 'sunguch', title: 'Sunguch and transitions', says: 'Who stands beside a slide, and how one slide becomes the next.', live: 'Every pose on a slide, and two slides with the four transitions',
    from: [...from(R, 'Sunguch'), ...from(M, 'Mascots', 'Ski (classic) and Sunguch', 'Transitions')] },
  { id: 'themes', title: 'Make a theme', says: 'From five colours to a look of your own.', live: 'Five colours to change beside a real slide, with the lines to copy',
    from: [...from(R, 'Looks'), ...from(M, 'Themes'), ...from(T, 'Before you start', 'Level 1: colours', 'Level 2: fonts and surfaces', 'Level 3: a look of your own', 'Who stands there', 'Use and share it', 'When a theme looks wrong')] },
  { id: 'compose', title: 'Your Compose app on a slide', says: 'A Gradle plugin that turns a composable into a demo.', live: 'The marker’s code beside its video, and the phones',
    from: from(P, 'What you can get', 'Before you start', '1. Add the plugin', '2. Mark a component', '3. Mark a full screen', '4. Export', '5. Put it on a slide', 'Everything you can say in the marker', 'When something goes wrong', 'What it works with', 'Good to know', 'The samples') },
  { id: 'assistants', title: 'Help from an AI assistant', says: 'Skills that help with your talk, and keep the words yours.', live: 'One card for each skill, with a sentence to start it',
    from: [...from(R, 'Help from an AI assistant'), ...from(M, 'Help from an AI assistant'), ...from(F, 'Skills for AI assistants')] },
  { id: 'website', title: 'Slides on your own website', says: 'Ski as React components, for people who write code.', live: 'The same text twice: one slide at a time, and as one page',
    from: [...from(R, 'For people who write code'), ...from(F, 'Use it', 'The format', { title: 'Give a talk', hold: 'Only the settings. The rest is on Give the talk' }, 'The editor', 'Demos', 'Ski (classic) and Sunguch', 'Themes', 'Characters', 'Transitions', 'Mascots on a slide')] },
  { id: 'look-up', title: 'Look things up', says: 'Every command, key and word.', live: 'One box that searches all of it',
    from: from(M, 'Shortcuts', 'Commands', 'What the words mean') },
  { id: 'fix', title: 'When something goes wrong', says: 'The message you see, and what to do.', live: 'One box that searches every message, also those about themes and the Gradle plugin',
    from: from(M, 'When something goes wrong') },
  { id: 'old-ski', title: 'Coming from the old Ski', says: 'What each part of a Kotlin deck turns into.', live: 'A slide in Kotlin, and the same slide as text',
    from: [...from(R, 'Why this one, if you know the old Ski'), ...from(F, 'Coming from the old Ski')] },
  { id: 'new', title: 'What’s new', says: 'What changed in each version.', live: 'The version number links to its release on GitHub',
    from: from('CHANGELOG.md', ...sectionsOf('CHANGELOG.md').filter(({ level, title }) => level === 2 && /^\d/.test(title)).map(({ title }) => title)) },
];

/** Headings that only hold others, or that the site answers in another way. */
export const ELSEWHERE: (From & { goes: string })[] = [
  { file: R, title: 'Ski', goes: 'Home' },
  { file: M, title: 'Start here', goes: 'A group in the manual. Its pages are below' },
  { file: M, title: 'Make a talk', goes: 'A group in the manual. Its pages are below' },
  { file: M, title: 'Give the talk', goes: 'A group in the manual. Its pages are below' },
  { file: M, title: 'Look things up', goes: 'A group in the manual. Its pages are below' },
  { file: F, title: 'Ski, for people who write code', goes: 'Slides on your own website' },
  { file: T, title: 'Make a theme', goes: 'Make a theme' },
  { file: P, title: 'Your Compose app on a slide', goes: 'Your Compose app on a slide' },
  { file: R, title: 'Licence', goes: 'Terms, and the foot of every page' },
  { file: F, title: 'Licence', goes: 'Terms, and the foot of every page' },
  { file: 'CHANGELOG.md', title: 'Changelog', goes: 'What’s new' },
];
/** Left out on purpose, and on their way out of the docs too. The build is fine with them there, and with them gone. */
const ON_A_COMPUTER = 'People write and give a talk on a computer, so the site doesn’t offer it on a phone or a tablet';
export const LEFT: (From & { why: string })[] = [
  { file: M, title: 'A small screen', why: `${ON_A_COMPUTER}. What a narrow window does is on The editor` },
  { file: M, title: 'Present on a phone or tablet', why: ON_A_COMPUTER },
];
const CODE = 'It is for people who change Ski itself, and they are in the repo already';
export const STAYS: (From & { why: string })[] = [
  { file: 'CHANGELOG.md', title: 'Next', why: 'Work that isn’t released yet' },
  { file: F, title: 'Work on it', why: CODE },
  { file: P, title: 'Work on the plugin itself', why: CODE },
  ...['Help with Ski', 'Run it', 'Where things are', 'Some rules', 'Releasing', 'How a change comes in'].map((title) => ({ file: 'CONTRIBUTING.md', title, why: CODE })),
  ...['Compose pieces', 'Add a piece', 'Good to know'].map((title) => ({ file: 'exporter/README.md', title, why: 'The older way, which the Gradle plugin replaced. Two guides for one job would confuse people' })),
  ...['NAME', 'Use it', 'Check it', 'Give it to someone'].map((title) => ({ file: 'starter-theme/README.md', title, why: 'It is copied into every new theme, for whoever gets that folder. Make a theme says the same' })),
];
