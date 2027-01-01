// The guides that come from the docs. Most words are the docs' own, read while building: see part() in ../guide.ts.
// What is written here is what a newcomer needs first, and something to try.
import { frontText } from '../../../cli/help.mjs';
import { paintFor, sunguch as hareInDots } from '../../../cli/terminal.mjs';
import { COMMANDS } from '../../../src/editor/manual/lists';
import { POSES } from '../../../themes/alpenglow';
import { codeIn, firstWords, read, REPO, section, sectionsOf, VERSION, warn } from '../docs';
import { guide, own, part, reads, wordsOf } from '../guide';
import { code, command, esc, line, list, md, pair, sunguch, type Page } from '../parts';
import { remoteInGuide } from '../remote/index';

const M = 'MANUAL.md', R = 'README.md', F = 'REFERENCE.md', T = 'THEMES.md', P = 'compose-plugin/README.md';
const picture = (name: string, alt: string, says = '') => `<figure><img src="assets/pictures/${name}.png" alt="${esc(alt)}" loading="lazy">${says ? `<figcaption>${says}</figcaption>` : ''}</figure>`;

// -------------------------------------------------------------------- Write

const write = () => guide('write', 'A talk in Ski is ordinary words, with a few lines that say where a slide starts, what waits for a press, and what only you see.', [
  own('what-a-talk-is-made-of', 'What a talk is made of', `
<p>Three words come back on every page:</p>
<ul class="roomy"><li>A <b>slide</b> is one screen of your talk.</li><li>A <b>step</b> is what one press of a key adds to a slide. A slide can have one step, or several.</li><li>Your <b>notes</b> are what you want to say. Only you see them.</li></ul>
<p>Here is one slide with two steps. Press the numbers under it, or change a word in the text.</p>
${pair(':: scene Why mine kept dying\n- Too much water\n\n:: beat\n- Too little light\n\n:: say\nPoint at the window.', 'A slide with two steps')}
<p>The text is how the text file looks. There, a slide is called a <code>scene</code>, a step is a <code>beat</code>, and notes are <code>say</code>. In <a href="editor.html">the editor</a> you never have to see those lines. There is a box for each thing.</p>`),
  part({ from: [M, 'Slides'], lead: '<p>These buttons are in the editor, which opens when you type <code>ski edit my-talk</code>.</p>' }),
  part({ from: [M, 'Steps'] }),
  part({ from: [M, 'Text'], swap: [['Text is [Markdown](#what-the-words-mean), so these work too:', 'Ski reads [Markdown](#what-the-words-mean), a simple way to write bold, lists and links in plain text. So these work too:']] }),
  part({ from: [M, 'Notes'] }),
  part({ from: [M, 'Time'] }),
  part({ from: [M, 'The text file'], lead: '<p>This part is for when you like to type everything yourself. If you use the boxes in the editor, you can skip it.</p>',
    after: `<p>Would you like to read a whole talk? <a href="${REPO}/blob/main/samples/start-fast/talk.md">This one</a> is about making an app start fast.</p>` }),
].join(''), { ski: true });

// --------------------------------------------------------------------- Show

const show = () => guide('show', 'Besides words, a slide can hold a chart, a piece of code, a picture, a QR code or a small working app. You can change every example on this page.', [
  part({ from: [M, 'Charts'], lead: '<p>You type names and numbers, and Ski draws the chart.</p>' }),
  part({ from: [M, 'Code'], lead: '<p>For talks about programming. If you don’t write code, skip this one.</p>', swap: [[/\n### Languages with colours[\s\S]*$/, `\n### Languages with colours\n\nWrite the short name after the three marks. Each block has its own language, so one talk can show several. The box above has colours for JavaScript and Kotlin only. Ski itself has them for all of these:\n\n<!-- list: languages -->`]] }),
  part({ from: [M, 'Pictures'] }),
  part({ from: [M, 'QR codes'], lead: '<p>A QR code is a square that a phone can read. People point their camera at it, and a page opens.</p>', swap: [['People point their phone\'s camera at it.', '']] }),
  part({ from: [M, 'Demos'], swap: [[/A demo that shows a whole screen[\s\S]*?<!-- list: phones -->/, 'A demo that shows a whole screen of an app has a phone around it. Choose another under **Phone around it**, or in the text file write its name after the name of the demo. Try it here:\n\n<div data-ski="phones" data-phones="PHONES"><!-- list: phones --></div>']],
    after: '<p>Do you have an app made with Compose? <a href="compose.html">This guide</a> turns it into a demo.</p>' }),
].join('').replace('PHONES', listIds()), { ski: true });
function listIds() { return [...list('phones').matchAll(/<code>([\w-]+)<\/code>/g)].map(([, id]) => id).join(' '); }

// ------------------------------------------------------------------- Editor

/** Places on the picture of the editor, in percents. site/make/pictures.ts says if one of them has moved. */
export const SPOTS: { name: string; box: [left: number, top: number, wide: number, high: number]; says: string }[] = JSON.parse(read('site/pictures/spots.json') || '[]');
const SPOT_SAYS = (name: string) => {
  const bullet = section(M, 'Around the editor').own.split('\n').find((one) => one.startsWith(`- **${name}:**`));
  if (!bullet) warn(`MANUAL.md doesn't describe "${name}" of the editor any more.`);
  return bullet ? line(bullet.replace(/^- \*\*.+?:\*\* /, '').replace(/ On a laptop this manual covers it\..*$/, ''), M) : '';
};
const editor = () => {
  reads(M, 'Around the editor', 'A small screen');
  return guide('editor', 'The editor is the page where you write your talk. It opens in your browser, and it looks at the same file on your computer that Ski shows to the audience.', [
    own('around-the-editor', 'Around the editor', `
<p>Press a number to see what is there.</p>
<div class="spots" data-spots><div class="spots-picture"><img src="assets/pictures/editor.png" width="1600" height="988" alt="The editor, with a talk about plants in it">
${SPOTS.map(({ name, box: [left, top, wide, high] }, i) => `<button type="button" style="left:${left}%;top:${top}%;width:${wide}%;height:${high}%" aria-pressed="false" aria-describedby="spot-${i + 1}"><b>${i + 1}</b><span class="unseen">${esc(name)}</span></button>`).join('')}</div>
<ol>${SPOTS.map(({ name }, i) => `<li id="spot-${i + 1}"><b>${esc(name)}:</b> ${SPOT_SAYS(name)}</li>`).join('')}</ol></div>
<p>To open it, type <code>ski edit my-talk</code> in a terminal. <a href="start.html">Getting started</a> shows how.</p>
${md(wordsOf({ from: [M, 'Around the editor'] }).replace(/^[\s\S]*?(?=### )/, '').replaceAll('This manual', 'The manual'), M)}`),
    own('a-small-screen', 'A narrow window', `
<p>In a narrow window the slide stays in view, and you see one other thing at a time. Nothing is missing.</p>
${md((section(M, 'A small screen').own.match(/^- \*\*[\s\S]*?(?=\n\n)/m)?.[0] ?? '').replace(', at the bottom or on the right', ''), M)}
<p>The editor opens only on the computer that runs Ski. A phone can’t open the one on your laptop.</p>`),
    part({ from: [M, 'Saving and undo'] }),
    part({ from: [M, 'Versions'], lead: '<p>This one is for people who use <a href="https://git-scm.com">git</a>, a program that keeps the history of files. Without it, <b>Undo</b> and your own copies do the job.</p>',
      after: `<p>${line(section(R, 'Keep versions').raw.split(/\n\n/)[1] ?? '', R)}</p>` }),
  ].join(''));
};

// ------------------------------------------------------------------ Present

const present = () => {
  reads(M, 'Two windows and a projector');
  return guide('present', 'On the day, Ski opens two windows. Yours tells you what to say and how much time is left. The other one is for the audience, and shows only the slides.', [
    part({ from: [M, 'Two windows and a projector'], title: 'Two windows', lead: '<p>Try it. Press <b>Next</b>, and then <b>Blank their screen</b>. With the keyboard, the arrows and <kbd>B</kbd> do the same.</p><div class="two-windows" data-ski="windows" data-blank="yes"></div>',
      drop: ['On the day', 'A clicker'],
      swap: [['### The clock', `### On the day

1. Press **Present** in the editor, or type \`ski present my-talk\` in a terminal.
2. Drag the audience's window to the screen that people look at. Click it, and press \`F\` for full screen.
3. Click your own window. The keys work in both.

If only your window opens, the browser stopped the other one. Press **Open the slides** in yours.

You can close either window and open it again. It comes back to the same place, with the clock still right.

<div class="careful"><h3>Try it in the room first</h3><p>We haven’t tested Ski with a projector, or with a clicker in your hand. If you plan to use one, try it with your own laptop before people come, and take an <a href="#offline-copy">offline copy</a> with you.</p></div>

### The clock`]] }),
    `<section class="part-more">${remoteInGuide()}</section>`,
    part({ from: [M, 'Notes and flashcards'], swap: [['Swipe a card away for the next.', 'Move a card away for the next.']] }),
    part({ from: [M, 'Whiteboard'] }),
    part({ from: [M, 'Light and dark'], swap: [['Look at the slides on the projector before people come in.', 'Look at the slides in the room before people come in.']] }),
    part({ from: [M, 'Offline copy'], lead: '<p>An offline copy is your talk in a folder of its own. It needs neither Ski nor the internet.</p>' }),
    own('the-keys', 'The keys', `<p>You only need the arrows. These are all of them, for both windows:</p>${list('talk keys')}<p>More keys are in <a href="look-up.html#shortcuts">Look things up</a>.</p>`),
  ].join(''), { ski: true });
};

// ------------------------------------------------------------------ Sunguch

const sunguchGuide = () => {
  reads(R, 'Sunguch');
  return guide('sunguch', 'Sunguch is a snow hare who can stand beside your words, and a transition is how one slide goes into the next. A new talk has neither, so you add them where they help.', [
    own('poses', 'Meet Sunguch', `
<p>Sunguch’s ears and legs are one pair of skis. What the hare does is called a <b>pose</b>. Choose one, and type what Sunguch says:</p>
<div data-ski="poses"><ul class="poses-flat">${POSES.map((pose) => `<li>${sunguch(pose)}<code>${pose}</code></li>`).join('')}</ul></div>
<p class="quiet">Sunguch is free to reuse. Take the hare to your own slides, site or stickers, under the same <a href="terms.html#sunguch">Apache License 2.0</a> as the code.</p>`),
    part({ from: [M, 'Mascots'] }),
    part({ from: [M, 'Ski (classic) and Sunguch'] }),
    part({ from: [M, 'Transitions'], swap: [['<!-- list: transitions -->', '<!-- list: transitions -->\n\nPress one, and watch the phone:\n\n<div data-ski="moves"></div>']] }),
  ].join(''), { ski: true });
};

// ------------------------------------------------------------------- Themes

const themes = () => {
  const five = codeIn(T, 'Level 1: colours')(1).code;
  return guide('themes', 'A theme is how your slides look: the colours, the letters, and who stands beside the words. You can make one of your own, and changing the colours needs no code.', [
    own('try-five-colours', 'Try it with five colours', `
<p>These five decide most of what people see. Change them, and when you like the slide, copy the lines. <a href="#level-1-colours">Level 1</a> shows where they go.</p>
<div data-ski="five" data-text="${esc(five)}">${code('css', five)}</div>`),
    own('looks', 'What you can make', `<div class="looks">
${picture('theme-colours', 'Four slides on warm paper: a title with a green mountain and an orange peak, a list, a chart with one bar in orange, and a closing slide', 'Only the colours are different here')}
${picture('theme-poster', 'The poster look: heavy capitals on cream, an orange sun behind the title, a line along the bottom that grows, and a chart on a dark slide', 'This one is drawn from nothing')}</div>`),
    part({ from: [M, 'Themes'], title: 'Choose a theme', swap: [[/\n\nYou can make a theme of your own[\s\S]*$/, '']] }),
    ...['Before you start', 'Level 1: colours', 'Level 2: fonts and surfaces', 'Level 3: a look of your own', 'Who stands there', 'Use and share it', 'When a theme looks wrong'].map((title) => part({ from: [T, title] })),
  ].join(''), { ski: true });
};

// --------------------------------------------------------------- Assistants

/** What to say to start each skill, in somebody's own words. A skill that isn't here gets a card without a sentence. */
const ASK: Record<string, string> = {
  'ski-write-talk': 'Help me write a ten minute talk about bread.',
  'ski-improve-talk': 'My talk is four minutes too long. What can go?',
  'ski-add-charts': 'Make a chart of the numbers in sales.csv.',
  'ski-add-code-pictures-demos': 'Put this screenshot on slide three.',
  'ski-use-mascots': 'Let Sunguch ask the question on slide two.',
  'ski-make-mascot': 'Draw a fox with three poses for my slides.',
  'ski-make-theme': 'Make the slides look like our website.',
  'ski-present-talk': 'I speak on Friday. Help me rehearse.',
  'ski-fix-talk': 'The last slide is cut off. Why?',
  'ski-import-slides': 'Turn this PowerPoint into a Ski talk.',
  'ski-export-compose-demo': 'Show the login screen of my app on a slide.',
};
const ORDER = Object.keys(ASK);
const assistants = (skills: string[]) => {
  const card = (name: string) => {
    const text = read(`skills/${name}/SKILL.md`);
    const title = text.match(/^# (.+)$/m)?.[1] ?? name;
    const says = (text.match(/^description: "(.+?\.) Use when/m)?.[1] ?? '').replace('a clicker, a projector and an offline copy', 'and an offline copy').replace('the two windows, and an', 'the two windows and an');
    if (!ASK[name]) warn(`There is a new skill, ${name}. Give it a sentence in site/make/pages/guides.ts.`);
    return `<li id="${name}"><h3>${esc(title)}</h3><p>${esc(says)}</p>${ASK[name] ? `<p class="ask">“${esc(ASK[name])}”</p>` : ''}<p><a href="${REPO}/blob/main/skills/${name}/SKILL.md"><code>${name}</code></a></p></li>`;
  };
  const known = [...skills].sort((a, b) => (ORDER.indexOf(a) + 99) % 99 - (ORDER.indexOf(b) + 99) % 99);
  return guide('assistants', 'An AI assistant such as Claude Code or Codex can help you with a talk. Ski comes with instructions that teach it how, and that tell it to keep the words yours.', [
    part({ from: [M, 'Help from an AI assistant'], title: 'Teach your assistant', lead: '<p>Each page of instructions is called a <b>skill</b>. You don’t need any of this to use Ski.</p>',
      swap: [[/^[\s\S]*?(?=`ski skills` lists)/, 'It has to be an assistant that can read the files on your computer. A skill is for one job, such as writing a talk or making a theme.\n\n'], ['- `ski skills add ski-write-talk --for claude` copies one.\n- `ski skills add all --for codex` copies all of them.', '```sh\nski skills add ski-write-talk --for claude\n```\n\nThat copies one. This copies all of them:\n\n```sh\nski skills add all --for codex\n```']] }),
    own('each-skill', 'Every skill', `<p>There are ${skills.length}. The sentence on a card is something you could say to start it.</p><ul class="cards">${known.map(card).join('')}</ul>`),
    part({ from: [F, 'Skills for AI assistants'], title: 'Where the files go' }),
  ].join(''));
};

// ------------------------------------------------------------------ Website

const website = () => {
  reads(F, 'Give a talk');
  const config = section(F, 'Give a talk').raw;
  return guide('website', 'Ski is also a set of React components. So the same text can be a talk, and an article on your own website that readers click through. This page is for people who write code.', [
    own('the-same-text-twice', 'The same text, twice', '<p><code>Player</code> shows one slide at a time, with arrows under it. <code>Article</code> shows all of it as one page to read.</p><div data-ski="reader"></div>'),
    part({ from: [F, 'Use it'], lead: `<p>It needs React 19 and a bundler, such as Vite. It doesn’t need Tailwind. Add it to your project:</p>${command('npm install ski-html')}` }),
    part({ from: [F, 'The format'] }),
    own('the-files-of-a-talk', 'The files of a talk', `<p>To give a talk, see <a href="present.html">Give the talk</a>. These settings are for projects with several talks.</p>${md(config.slice(config.indexOf('A talk folder can have'), config.indexOf('Three commands help')), F)}`),
    part({ from: [F, 'The editor'], swap: [[/- \*\*It fits the screen\.\*\* .*\n/, '- **It fits the window.** Three columns when there is room, and one thing at a time in a narrow window.\n']] }),
    ...['Demos', 'Ski (classic) and Sunguch', 'Themes', 'Characters', 'Transitions', 'Mascots on a slide'].map((title) => part({ from: [F, title], ...(title === 'Mascots on a slide' && { swap: [[/\n\nThese lines are for decks and talks\. A video[^\n]*/, '']] as [RegExp, string][] }) })),
  ].join(''), { ski: true });
};

// ----------------------------------------------------------- Look it up, and fix it

const finder = (label: string, hint: string) => `<div class="finder" data-finder><label for="find">${label}</label><input id="find" type="search" autocomplete="off" placeholder="${hint}"><p role="status"></p></div>`;
/** Every row and entry that the box can find. */
const findable = (html: string) => html.replace(/<tbody>\s*<tr>/g, '<tbody><tr data-row>').replace(/<\/tr>\s*<tr>/g, '</tr><tr data-row>');

const coloured = (said: string) => {
  let open = false;
  const html = esc(said).replace(/\x1b\[([\d;]*)m/g, (_, how: string) => {
    const before = open ? '</span>' : '';
    const rgb = how.match(/^38;2;(.+)$/)?.[1];
    open = how !== '0' && how !== '';
    return before + (open ? `<span style="${rgb ? `color:rgb(${rgb.replaceAll(';', ',')})` : 'font-weight:700;color:#fff'}">` : '');
  });
  return `<span>${html}${open ? '</span>' : ''}</span>`;
};
/** What `ski` prints in a terminal, with its colours and its hare, from the command's own code. The hare has a
    column of its own, because a browser's dots aren't always as wide as its letters. */
const terminal = () => coloured(hareInDots('hello', true).join('\n')) + coloured(frontText(paintFor({ colour: true, deep: true, drawings: true, width: 120 }), VERSION));

const lookUp = () => {
  const words = section(M, 'What the words mean').raw.split(/\n\n/).flatMap((one) => { const found = one.match(/^\*\*(.+?)\.\*\* ([\s\S]+)$/); return found ? [found] : []; });
  return guide('look-up', 'Every key, every command, every line of the text file and every word Ski uses.', findable([
    part({ from: [M, 'Shortcuts'], title: 'Keys', lead: '<p>On a Mac, press <kbd>Cmd</kbd> where it says <kbd>Ctrl</kbd>.</p>' }),
    part({ from: [M, 'Commands'], swap: [['Opens this editor', 'Opens the editor'], ['a page of this manual', 'a page of the manual']], lead: `<p>A command is a line you type in a terminal. Type <code>ski</code> alone to see the ones you need most:</p><figure class="terminal"><pre tabindex="0" aria-label="What the ski command prints: its version and its commands">${terminal()}</pre></figure>` }),
    own('lines', 'Lines of the text file', `<p>In <code>talk.md</code>, a line that starts with two colons tells Ski to do something. There are ${Object.keys(COMMANDS).length}, and one more for poses:</p>${list('commands')}${list('theme words')}<p><a href="write.html#the-text-file">Write a talk</a> has a whole slide as an example.</p>`),
    own('what-the-words-mean', 'What the words mean', `<dl class="words-list">${words.map(([, word, says]) => `<div data-row><dt>${esc(word)}</dt><dd>${line(says, M)}</dd></div>`).join('')}</dl>`),
  ].join('')), { top: finder('Find a key, a command or a word', 'For example: blank, pack, notes') });
};

interface Trouble { says: string; then: string }
/** Problems written as a bold message with the answer after it. */
const inBold = (raw: string, file: string, split: RegExp): Trouble[] => raw.split(split).flatMap((one) => {
  const found = one.match(/^(?:- )?\*\*(.+?)\*\*([\s\S]*)$/);
  return found ? [{ says: line(found[1].replace(/\.$/, '') + (/^, (or [^.]+)\./.exec(found[2])?.[0].replace(/\.$/, '') ?? ''), file), then: md(found[2].replace(/^, or [^.]+\.\s*/, '').replace(/^\.\s*/, '').trim(), file) }] : [];
});
const fix = () => {
  const entry = ({ says, then }: Trouble, id?: string) => `<div class="trouble" data-row${id ? ` id="${id}"` : ''}><h3>${says}</h3><div>${then}</div></div>`;
  const kids = sectionsOf(M).filter((one) => one.parent === 'When something goes wrong');
  return guide('fix', 'Look for the message on your screen, or for what you see. Most of these take less than a minute.', [
    own('installing', 'Installing Ski', [
      { says: '“command not found: ski”, or “ski is not recognized”', then: `<p>Ski isn’t installed yet, or the terminal was open before you installed it. Close the terminal and open it again. If that doesn’t help, install it once more:</p>${command('npm install -g ski-html')}` },
      { says: '“command not found: npm”, or “npm is not recognized”', then: '<p>Node is missing. Get it from <a href="https://nodejs.org">nodejs.org</a>, then close the terminal and open it again.</p>' },
      { says: '“EACCES” or “permission denied”', then: '<p>Your computer doesn’t let Node install things for everybody. Write <code>npx ski-html</code> wherever this site says <code>ski</code>, and you need no installing.</p>' },
      { says: '“running scripts is disabled on this system”', then: '<p>You are in PowerShell on Windows. Open <b>Command Prompt</b> instead, and type the same line there.</p>' },
      { says: 'Something else is missing', then: `<p>Ask Ski. It only looks, and says how to get what is missing:</p>${command('ski doctor')}` },
    ].map((one) => entry(one)).join('')),
    own('when-something-goes-wrong', 'Writing and giving a talk', kids.map((one) => entry({ says: line(one.written, M), then: md(one.raw, M) }, one.slug)).join('')),
    own('themes', 'A theme of your own', `<p>Run <code>ski check-theme my-look</code> first. It finds most of what is below.</p>${inBold(section(T, 'When a theme looks wrong').raw, T, /\n(?=- \*\*)/).map((one) => entry(one)).join('')}`),
    own('compose', 'Your Compose app on a slide', `<p>${line(firstWords(section(P, 'When something goes wrong').raw), P)}</p>${inBold(section(P, 'When something goes wrong').raw, P, /\n\n(?=\*\*)/).map((one) => entry(one)).join('')}`),
    own('still-stuck', 'Still stuck?', `<p><code>ski check my-talk</code> reads your talk and says what is wrong in it, and on which line.</p>${command('ski check my-talk')}<p>If that doesn’t help, <a href="${REPO}/issues">ask on GitHub</a>. Everybody can read what you write there, so leave out anything private. Say which version you have: <code>ski</code> shows it on its first line.</p>`),
  ].join(''), { top: finder('Find a message', 'For example: port, picture, Java') });
};

// ------------------------------------------------------------- The old Ski, and what's new

const KOTLIN = `slide(
    label = "Why mine kept dying",
    transition = ScreenTransition.Fade,
    notes = listOf(
        "Ask who has done this."
            .toAnnotatedString(),
    ),
) {
    // A composable of your own
    DyingPlantsScreen()
}`;
const TEXT = `:: scene Why mine kept dying
:: transition fade
- Too much water
- Too little light

:: say
Ask who has done this.`;
const oldSki = () => guide('old-ski', 'There was a Ski before this one, where you wrote slides in Kotlin. This page is for people who have a deck like that. If you never used it, you can skip this page.', [
  own('the-same-slide', 'The same slide, before and now', `<div class="before-now"><div><p><b>The old Ski:</b> a function in Kotlin.</p>${code('kotlin', KOTLIN, { copy: false })}</div><div><p><b>This Ski:</b> a few lines of text.</p>${code('talk', TEXT)}</div></div>`),
  part({ from: [R, 'Why this one, if you know the old Ski'], title: 'What is different', swap: [[/ \[The reference\]\(REFERENCE\.md#coming-from-the-old-ski\) has the details[^\n]*/, ' The details are below.']] }),
  part({ from: [F, 'Coming from the old Ski'], title: 'Part by part', swap: [['Back and next, for clickers', 'Back and next']] }),
].join(''));

const date = (written: string) => new Date(`${written}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const news = () => guide('new', 'What changed in each version. The newest is at the top.', [
  `<section class="part"><p>Do you have an older Ski? This line brings you the newest:</p>${command('npm install -g ski-html')}</section>`,
  ...sectionsOf('CHANGELOG.md').filter(({ level, title }) => level === 2 && /^\d/.test(title)).map(({ title, raw, slug }, i) => {
    const [number, day] = title.split(' - ');
    return `<section class="part version" id="${slug}"><h2>${esc(number)}</h2><p class="quiet">${day ? date(day) : ''}. <a href="${REPO}/releases/tag/v${number}">This version on GitHub</a></p>${i === 0 && raw.includes(':: transition') ? '<p>Slides can now move into each other. Press one of these, and watch the phone:</p><div data-ski="moves"></div>' : ''}${md(raw, 'CHANGELOG.md')}</section>`;
  }),
].join(''), { ski: true });

export const guides = (skills: string[]): Page[] => [write(), show(), editor(), present(), sunguchGuide(), themes(), assistants(skills), website(), lookUp(), fix(), oldSki(), news()];
