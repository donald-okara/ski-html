import { code, command, esc, peak, sunguch, type Page } from '../parts';
import { remoteOnHome } from '../remote/index';
import { EXAMPLES, TITLE, WORDS } from '../browser/talks';

// For somebody who has never heard of Ski. One idea on each screen: a heading, a sentence or two, one thing to play
// with. What needs more words than that belongs in a guide. site/make/CONTENT.top.md says what went where.
const picture = (name: string, alt: string) => `<img src="assets/pictures/${name}.png" alt="${esc(alt)}" loading="lazy">`;
/** What stands there when scripts are off. */
const flat = (html: string) => `<noscript>${html}</noscript>`;
const more: [to: string, ask: string, says: string][] = [
  ['themes.html', 'Want your own colours?', 'Start with five colours, or draw a whole new look.'],
  ['assistants.html', 'Do you use an AI assistant?', 'Teach it to help with your talk, and keep the words yours.'],
  ['website.html', 'Do you build websites?', 'Put your slides on a page of your own.'],
  ['guides.html', 'Just looking around?', 'See every guide, one job at a time.'],
];

export const home = (): Page => ({
  file: 'index.html', title: 'Ski: write your talk, and get the slides', kind: 'run', ski: true,
  says: 'Ski is a free tool for anyone who gives talks. You type what you want to show, and it puts your words on slides.',
  body: `<div class="rail" data-rail aria-hidden="true"></div>
<section class="hero" id="top" data-gate="Start" data-pose="hello">
  <div class="mountain" aria-hidden="true">${peak()}</div>
  <div class="in">
    <div class="hero-words"><h1><span>Write your talk.</span> <span>Ski makes the slides.</span></h1>
    <p class="lead">Ski is a free tool for anyone who gives talks. You type what you want to show, and it puts your words on slides.</p>
    <p class="do"><a class="button big" href="#try">Try it on this page</a></p></div>
    <div class="hero-slides"><div class="on-slide" aria-hidden="true">${sunguch('hello')}</div><div data-ski="fan">${flat(picture('looks', 'Six slides made with Ski: a list, a piece of code and a short text, each in light and in dark colours'))}</div></div>
  </div>
</section>

<section class="in one" id="try" data-gate="Try it" data-pose="typing" aria-labelledby="try-it">
  <div class="words"><h2 id="try-it">Change a word, and the slide changes</h2>
  <p>Go on, type something of your own. It stays on this page.</p></div>
  <div data-ski="first">${flat(`<p><b>${esc(TITLE)}</b></p><p>${esc(WORDS)}</p>`)}</div>
</section>

<section class="in one" id="looks" data-gate="The look" data-pose="surprised" aria-labelledby="no-design">
  <div class="words"><h2 id="no-design">You don’t have to design anything</h2>
  <p>Ski chooses the sizes, the colours and where things go. Every slide comes in light and in dark.</p></div>
  <div class="both" data-ski="looks">${flat(picture('looks', 'The same three slides twice: in light colours above, and in dark colours below'))}</div>
</section>

<section class="in one" id="more-than-words" data-gate="Charts" data-pose="point" aria-labelledby="chart">
  <div class="words"><h2 id="chart">Need a chart? Type the numbers</h2>
  <p>Your whole talk is one text file. A line that starts with <code>::</code> tells Ski what to do: here, it starts a slide.</p></div>
  <div data-ski="try">${flat(`<div class="try-flat">${code('talk', EXAMPLES[0].text, { copy: false })}${picture('text-to-slides', 'Two pieces of text on the left, and the slide each one makes on the right')}</div>`)}</div>
</section>

<section class="in one side" id="sunguch" data-gate="Sunguch" data-pose="celebrate" aria-labelledby="meet">
  <div class="words"><h2 id="meet">Sunguch comes along, if you like</h2>
  <p>Sunguch is a snow hare whose ears and legs are skis. You decide which slides it stands on, and what it does there.</p></div>
  <div data-ski="friend">${flat(`<p class="friend-flat">${(['hello', 'think', 'celebrate'] as const).map((pose) => sunguch(pose)).join('')}</p>`)}</div>
</section>

<section class="in one" id="windows" data-gate="On the day" data-pose="explain" aria-labelledby="two-windows">
  <div class="words"><h2 id="two-windows">On the day, only you see your notes</h2>
  <p>Ski opens two windows: one for you, and one for the audience. Press <b>Next</b>, and both move.</p></div>
  <div class="two-windows" data-ski="windows">${flat(picture('two-windows', 'The presenter’s dark window, with the slide, the notes and a clock, and in front of it the audience’s window with only the slide'))}</div>
</section>

${remoteOnHome()}

<section class="in one side flip" id="offline" data-gate="No internet" data-pose="think" aria-labelledby="no-internet">
  <div class="words"><h2 id="no-internet">The internet can drop. Your slides stay</h2>
  <p>Ski runs on your own computer. You can also <a href="start.html#take-it-with-you">take a copy of your talk</a> to a computer that doesn’t have Ski.</p></div>
  <div data-ski="offline"></div>
</section>

<section class="in one side flip begin" id="begin" data-gate="Your turn" data-pose="hello" aria-labelledby="your-turn">
  <div class="words"><h2 id="your-turn">Your first talk takes about five minutes</h2>
  <p>You install Ski once, with a line you type on your computer. Then you write in your browser, and it saves as you go.</p>
  <p class="do"><a class="button big" href="start.html">Make your first talk</a></p></div>
  <figure class="editor">${picture('editor', 'Where you write: the slides in a list on the left, the slide in the middle with boxes for its title, words and notes, and the time on the right')}</figure>
  <div class="know"><p class="quiet">Used to a terminal, and have Node 22 or newer? This is the line:</p>${command('npm install -g ski-html')}</div>
</section>

<section class="in one" id="more" data-gate="More" data-pose="goodbye" aria-labelledby="there-is-more">
  <h2 id="there-is-more">There’s more, when you want it</h2>
  <div class="more-for">
    <a class="for-apps" href="compose.html"><span class="peek"><img src="assets/demos/garden-screen/still.png" alt="" loading="lazy"></span><span><b>Do you make apps with Compose?</b><span>Show your own Android or Kotlin Multiplatform app on a slide. There is a Gradle plugin for it.</span></span></a>
    <ul>${more.map(([to, ask, says]) => `<li><a href="${to}"><b>${ask}</b><span>${says}</span></a></li>`).join('')}</ul>
  </div>
</section>`,
});
