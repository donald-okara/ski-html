import { codeIn, firstWords, read, REPO, section, VERSION } from '../docs';
import { code, command, doc, esc, line, md, phoneNames, tableIn, type Page } from '../parts';

const P = 'compose-plugin/README.md';
const GARDEN = 'compose-plugin/samples/garden/app/src/main/kotlin/com/example/garden/';

/** A marker and its function, straight from the sample app, so the code and the video are the same thing. */
const markerIn = (file: string, name: string) => {
  const text = read(GARDEN + file);
  const from = text.lastIndexOf('@SkiDemo(', text.indexOf(`name = "${name}"`));
  return text.slice(from, text.indexOf('\n\n', from) < 0 ? undefined : text.indexOf('\n\n', from)).trimEnd();
};
const touchesIn = (kotlin: string) => [...kotlin.matchAll(/SkiTouch\(at = ([\d.]+)/g)].map(([, at]) => Number(at));
const secondsIn = (kotlin: string) => Number(kotlin.match(/seconds = ([\d.]+)/)?.[1] ?? 4);
/** The numbers of the lines that have these words, from 1. */
const at = (text: string, ...words: string[]) => text.split('\n').flatMap((one, i) => (words.some((word) => one.includes(word)) ? [i + 1] : []));

const timed = (kotlin: string, name: string, what: string) => {
  const touches = touchesIn(kotlin);
  const ids = Object.fromEntries(at(kotlin, 'SkiTouch(at').map((row, i) => [row, `touch-${i}`]));
  return `<div class="timed"><div class="timed-code">${code('kotlin', kotlin, { name: what, ids })}</div>
<div class="timed-play" data-ski="player" data-piece="${name}" data-seconds="${secondsIn(kotlin)}" data-touches="${touches.join(' ')}"></div></div>`;
};

/** The README's list of problems: a bold message, then what to do. */
const problems = () => section(P, 'When something goes wrong').raw.split(/\n\n(?=\*\*)/).filter((part) => part.startsWith('**')).map((part) => {
  const [, says, rest] = part.match(/^\*\*(.+?)\*\*([\s\S]*)$/)!;
  return `<details><summary>${line(says.replace(/\.$/, ''), P)}</summary>${md(rest.trim().replace(/^, (or the .+?)\. /, '$1. ').replace(/^\. /, ''), P)}</details>`;
}).join('');

/** The swipe, drawn: four numbers, across and down, from 0 to 1. */
const swipe = `<figure class="swipe"><svg viewBox="0 0 250 268" role="img" aria-label="A screen with a finger that starts at 0.5 across and 0.8 down, and moves up to 0.5 across and 0.2 down">
<rect x="62" y="24" width="128" height="226" rx="16" class="swipe-screen"/>
<path d="M62 50.8H190M62 204.8H190M126 24V250" class="swipe-grid"/>
<path d="M126 200V76" class="swipe-way"/><path d="M114 90L126 74L138 90" class="swipe-way"/>
<circle cx="126" cy="204.8" r="13" class="swipe-finger"/>
<text x="62" y="15">0</text><text x="126" y="15" text-anchor="middle">across</text><text x="190" y="15" text-anchor="end">1</text>
<text x="52" y="73" text-anchor="end">0.2</text><text x="52" y="209" text-anchor="end">0.8</text><text x="52" y="141" text-anchor="end">down</text>
</svg><figcaption>From half across and low down, to half across and high up. So the list moves up.</figcaption></figure>`.replaceAll('50.8H', '69.2H').replace('V76', 'V82');

export const compose = (): Page => {
  const [settings, top, module, targets] = [0, 1, 2, 3].map((nth) => codeIn(P, '1. Add the plugin')(nth).code);
  const [plant, garden] = [markerIn('PlantCard.kt', 'plant-card'), markerIn('GardenScreen.kt', 'garden-screen')];
  const tag = codeIn(P, '2. Mark a component')(1).code;
  const path = codeIn(P, '3. Mark a full screen')(1).code;
  const [live, one] = [0, 1].map((nth) => codeIn(P, 'What you can get')(nth).code);
  const report = codeIn(P, '4. Export')(1).code;
  const plugin = at(top, 'ski-html')[0];
  const mavens = at(settings, 'jitpack');
  return {
    file: 'compose.html', title: 'Your Compose app on a slide · Ski', says: 'A Gradle plugin that turns parts of your own Compose app into demos for a Ski talk.', here: 'compose.html', kind: 'run', ski: true,
    body: `<div class="rail" data-rail aria-hidden="true"></div>
<section class="in compose-top" id="top" data-gate="Start" data-pose="hello">
  <div class="words"><h1>Your Compose app on a slide</h1>
  <p class="lead">A Gradle plugin turns parts of your own app into demos for a Ski talk. You mark a composable, run one command, and write its name on a slide.</p>
  <p>If you can build your app, you can do this. It works in Android apps, and in Kotlin Multiplatform (KMP) apps with Compose Multiplatform.</p>
  <p>Your app stays as it is: the marker does nothing in it, and an ordinary build does none of this work.</p></div>
  <div class="slide" data-ski="slide" data-text=":: mascot off&#10;:: scene A garden in your pocket&#10;The whole app fits in one hand.&#10;:: demo garden-screen"></div>
  <ol class="journey" aria-label="The whole way, in three moves">
    <li><b>Mark it</b>${code('kotlin', '@SkiDemo(name = "garden-screen", …)', { copy: false })}<span>in your app</span></li>
    <li><b>Export it</b>${code('sh', './gradlew skiExport --to my-talk', { copy: false })}<span>in a terminal</span></li>
    <li><b>Show it</b>${code('talk', ':: demo garden-screen', { copy: false })}<span>in your talk</span></li>
  </ol>
</section>

<section class="in" id="what-you-can-get" data-gate="What you get" data-pose="explain" aria-labelledby="get">
  <h2 id="get">What you get depends on your app</h2>
  <fieldset class="which" data-which><legend>Which kind of app do you have?</legend>
    <label><input type="radio" name="app" value="android"><span><b>Android only</b>Jetpack Compose</span></label>
    <label><input type="radio" name="app" value="kmp"><span><b>Multiplatform</b>Compose Multiplatform</span></label>
    <label><input type="radio" name="app" value="both" checked><span><b>Show both</b>I’m just reading</span></label>
  </fieldset>
  <ul class="gets">
    <li class="yes"><h3>Video</h3><p>A short, silent recording of the component. It follows taps you set in advance.</p><p class="says">Every app. It needs ffmpeg.</p></li>
    <li class="yes"><h3>Still</h3><p>One picture at a moment you choose, like a screenshot. It shows in previews, and when the video can’t play.</p><p class="says">Every app, always.</p></li>
    <li class="ask"><h3>Interactive</h3><p>The real component, running in the slide. People can tap, type and scroll.</p>
      <p class="says for-kmp">Yes, if the module has a web target <b>and you ask for it</b>.</p>
      <p class="says no for-android">Not for an Android-only app. A slide is a web page, and code that is only for Android can’t run in one. The video still shows the real component.</p></li>
  </ul>
  <p><b>You get a video and a still if you say nothing.</b></p>
  <details class="for-kmp"><summary>Ask for the interactive version</summary><p>In the module’s <code>build.gradle.kts</code>, for all its demos:</p>${code('kotlin', live, { name: 'build.gradle.kts' })}<p>Or in one marker, with <code>SkiChoice.Yes</code> or <code>SkiChoice.No</code>:</p>${code('kotlin', one, { here: at(one, 'SkiChoice.Yes') })}<p>A copy from <code>ski pack</code> plays the video, because browsers don’t run the interactive version from a file.</p></details>
  <details><summary>Only want stills?</summary><p>Write <code>video = false</code> in <code>ski { }</code>. Then you don’t need ffmpeg.</p></details>
</section>

<section class="in" id="before-you-start" data-gate="Before" data-pose="rest" aria-labelledby="before">
  <h2 id="before">Before you start</h2>
  <ol class="ready">
    <li><h3>Ski</h3><p>Version 0.3.0 or later. It needs Node 22 or newer. The same command updates an older Ski.</p>${command('npm install -g ski-html')}</li>
    <li><h3>ffmpeg</h3><p>For the videos. Type <code>ski doctor</code> to see if you have it. <a href="#4-export">Step 4</a> shows how to get it.</p>${command('ski doctor')}</li>
    <li><h3>A talk</h3><p>Make it before you export. Without a <code>talk.md</code> in the folder, the demos don’t land where a talk looks for them.</p>${command('ski new my-talk')}</li>
  </ol>
</section>

<section class="in step" id="1-add-the-plugin" data-gate="1. Add" data-pose="point" aria-labelledby="add">
  <h2 id="add"><i>1</i> Add the plugin</h2>
  <p>A Gradle plugin is a small addition to how your app is built. You add it once, in three files. Open your project in Android Studio, or wherever you work.</p>
  <div class="careful"><h3>Three things to get right</h3><ul>
    <li><b>It comes from JitPack only.</b> It isn’t in the Gradle Plugin Portal or on Maven Central.</li>
    <li><b>The <code>maven</code> line goes in both lists</b> of <code>settings.gradle.kts</code>.</li>
    <li><b>The version starts with a v:</b> <code>v${VERSION}</code>. Ski and the plugin have the same number.</li>
  </ul></div>
  <div class="files">
    <div><p><b>In the top folder.</b> Add the lit lines to both lists of places. Keep what is there already.</p>${code('kotlin', settings, { name: 'settings.gradle.kts', here: mavens, tags: { [mavens[0]]: 'list 1', [mavens[1]]: 'list 2' } })}</div>
    <div><div><p><b>In the top folder.</b> Add the lit line, beside the plugins you have.</p>${code('kotlin', top, { name: 'build.gradle.kts', here: [plugin] })}</div>
    <div><p><b>In the module with your composables,</b> often <code>app</code>, <code>composeApp</code> or <code>shared</code>. This one has no version.</p>${code('kotlin', module, { name: 'app/build.gradle.kts', here: at(module, 'ski-html') })}</div>
    <p>Press <b>Sync</b> in Android Studio.</p></div>
  </div>
  <div class="for-kmp more" id="for-a-kmp-app"><h3>For a KMP app</h3>
    <div class="beside-demo"><div><p>The module needs a desktop target, because that draws the stills and the videos. For the interactive version it needs a web target too, and <code>ski { live = true }</code>. Add the ones you don’t have:</p>
    ${code('kotlin', targets, { name: 'build.gradle.kts', here: at(targets, 'jvm()', 'wasmJs') })}
    <p>Ski never adds a target by itself. If one is missing, it says which line to add.</p>
    <p><b>A library without a web version</b> stops the web target, and Ski then tells you its name. You still get the video and the still.</p>
    <p><b>A strict setting:</b> if your <code>settings.gradle.kts</code> says <code>RepositoriesMode.FAIL_ON_PROJECT_REPOS</code>, change it to <code>RepositoriesMode.PREFER_PROJECT</code>. Kotlin downloads its web tools from places that the strict setting refuses.</p>
    <p>Put what you want to show in <code>src/commonMain</code>.</p></div>
    <div data-ski="piece" data-piece="order-screen" data-phone="iphone-17" data-says="The bakery, a small KMP app in the samples"></div></div>
  </div>
</section>

<section class="in step" id="2-mark-a-component" data-gate="2. Mark" data-pose="typing" aria-labelledby="mark">
  <h2 id="mark"><i>2</i> Mark a component</h2>
  <p>Write a small function without parameters, just as you do for a preview, and mark it. It can be private. This one says: record for three seconds, and after 0.8 seconds tap the button with the word “Water”.</p>
  ${timed(plant, 'plant-card', 'PlantCard.kt')}
  <div class="pair">
    <div><h3>Find the button by its tag</h3><p>A tag is the best practice. A <code>text</code> must be exactly what is on the screen, so it stops working when you change the words or the language. Tags you already have for your UI tests work as they are.</p>${code('kotlin', tag)}<p>If there are several with the same text or tag, Ski takes the first. So in a list, give each row its own tag.</p></div>
    <div><h3>Use made-up data</h3><p>Everybody in the room will see it. A view model, a login or the network won’t work here either, so pass plain values, as in a preview.</p><h3>Use your own theme</h3><p>It is <code>GardenTheme</code> in this example. Without it the colours and the letters are not yours.</p></div>
  </div>
</section>

<section class="in step" id="3-mark-a-full-screen" data-gate="3. Full screen" data-pose="surprised" aria-labelledby="full">
  <h2 id="full"><i>3</i> Mark a full screen</h2>
  <p>Add <code>fullScreen = true</code>. The screen is drawn as on a phone, and Ski puts a phone around it on the slide. Each <code>SkiTouch</code> is a tap of a finger that isn’t there. Play it, or move the time yourself.</p>
  ${timed(garden, 'garden-screen', 'GardenScreen.kt')}
  <div class="pair"><div><h3>Scroll or swipe</h3><p>Add a <code>path</code>: where the finger starts and ends, as across and down, from 0 to 1.</p>${code('kotlin', path.replace(/,? +(lasts.*?)\)\s+\/\/ moves up/, ',\n    $1)').replace('tag = "plants", ', 'tag = "plants",\n    '))}</div>${swipe}</div>
</section>

<section class="in step" id="4-export" data-gate="4. Export" data-pose="think" aria-labelledby="export">
  <h2 id="export"><i>4</i> Export</h2>
  <p>To export is to let Ski run your components on your computer, and save what they look like in the folder of your talk.</p>
  <p>Open a terminal in the top folder of your app. In Android Studio that is the <b>Terminal</b> tab. In this line, <code>path/to/my-talk</code> stands for the folder of your talk, the one with <code>talk.md</code>. A full path is safest.</p>
  ${command('./gradlew skiExport --to path/to/my-talk')}
  <div class="pair"><div><p>At the end Ski says what each demo got, and what to do next:</p>${code('', report, { copy: false })}</div>
  <div><h3>Get ffmpeg first</h3><p>The videos need it. It is a free program. Without it you still get the stills.</p>${tableIn(P, '4. Export', 0).replace(/<thead>[\s\S]*?<\/thead>/, '')}
  <h3>How long it takes</h3><p>The first export takes a few minutes, because Gradle gets what it needs from the internet. After that, the small sample here takes about 20 seconds. The interactive version takes a minute or two more each time.</p>
  <h3>Only one demo</h3>${command('./gradlew skiExport --demo plant-card --to path/to/my-talk')}</div></div>
  <h3>The files</h3>${tableIn(P, '4. Export', 1)}
</section>

<section class="in step" id="5-put-it-on-a-slide" data-gate="5. Show" data-pose="celebrate" aria-labelledby="show">
  <h2 id="show"><i>5</i> Put it on a slide</h2>
  <p>In <code>talk.md</code>, or in the editor: press <b>+ Add</b>, then <b>Demo</b>, and choose it by name. The phone is drawn by Ski, so you can change it without a new export. Try it:</p>
  <div data-ski="phones" data-phones="${phoneNames.join(' ')}">${tableIn(P, '5. Put it on a slide')}</div>
  <p>A full screen gets a Pixel 8 if you say nothing. A small component gets no phone unless you ask. Then look at it: <code>ski present my-talk</code>.</p>
</section>

<section class="in" id="everything-you-can-say-in-the-marker" data-gate="All of it" data-pose="explain" aria-labelledby="all">
  <h2 id="all">Everything you can say in the marker</h2>
  ${doc(P, 'Everything you can say in the marker')}
</section>

<section class="in" id="when-something-goes-wrong" data-gate="Trouble" data-pose="think" aria-labelledby="wrong">
  <h2 id="wrong">When something goes wrong</h2>
  <p>${line(firstWords(section(P, 'When something goes wrong').raw), P)}</p>
  <div class="problems">${problems()}</div>
</section>

<section class="in" id="what-it-works-with" data-gate="Good to know" data-pose="goodbye" aria-labelledby="works">
  <h2 id="works">What it works with</h2>
  ${doc(P, 'What it works with')}
  <h2 id="good-to-know">Good to know</h2>
  ${doc(P, 'Good to know').replace(/\(?step 1\)?/g, '<a href="#1-add-the-plugin">step 1</a>')}
  <h2 id="the-samples">The samples</h2>
  <p>Everything in them is made up. The garden is a small Android-only app with a library module, and the bakery is a KMP app with a web target. <a href="${REPO}/tree/main/compose-plugin/samples">Open them in the repository</a>.</p>
</section>`,
  };
};
void esc;
