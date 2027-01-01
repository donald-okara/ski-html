import { codeIn, REPO } from '../docs';
import { guide, own, reads } from '../guide';
import { code, command, esc, md, tableIn, type Page } from '../parts';
import { section } from '../docs';

const R = 'README.md';
// The words are the README's ("Start" to "Take it with you") and the manual's ("Your first talk"). What is added is for
// somebody who has never opened a terminal. What the terminal answers was copied from Ski itself.
export const start = (): Page => {
  reads(R, 'Start', 'Write', 'Give the talk', 'Take it with you');
  reads('MANUAL.md', 'Your first talk');
  const talk = codeIn(R, 'Write')(0).code;
  return guide('start', 'In about five minutes you go from nothing to your first talk. You need no experience with any of this.', `
${own('the-terminal', 'First, open a terminal', `
<p>You start Ski by typing a line in a <b>terminal</b>. That is a window where you type what the computer should do, and press Enter. Every Mac and every Windows computer has one.</p>
<ul class="roomy">
<li><b>On a Mac:</b> press <kbd>Cmd</kbd> and the space bar together, type <code>Terminal</code>, and press Enter.</li>
<li><b>On Windows:</b> open the Start menu, type <code>Command Prompt</code>, and press Enter.</li>
<li><b>On Linux:</b> look for <b>Terminal</b> among your programs.</li>
</ul>
<p>A window opens with a little text in it, and a place to type. That’s all you need it for: a few lines, one at a time. On this page they look like the one below. Press <b>Copy</b>, paste it in the terminal, and press Enter. Leave out the <code>$</code>: it only shows where a line starts.</p>`)}

${own('start', 'Install Ski', `
<p>You do this once. Ski runs on <b>Node</b>, a free program that many tools need. First see if you have it:</p>
${command('node --version')}
<p>If it answers with a number such as <code>v24.1.0</code>, and the first part is 22 or higher, you’re fine. If it gives an error or a lower number, download Node from <a href="https://nodejs.org">nodejs.org</a>, open the file, and click through. Then close the terminal, open it again, and try the same line.</p>
<p>Now install Ski:</p>
${command('npm install -g ski-html')}
<p>It needs the internet, and it can take a minute. When you can type again, it’s done. The same line also updates an older Ski later on.</p>
<details class="help"><summary>It says “EACCES” or “permission denied”</summary><p>Your computer doesn’t let Node install things for everybody. You can use Ski without installing it: write <code>npx ski-html</code> wherever this site says <code>ski</code>. For example:</p>${command('npx ski-html new my-talk')}<p>The first time, it asks if it may fetch Ski. Press Enter to say yes.</p></details>
<details class="help"><summary>It says “running scripts is disabled on this system”</summary><p>You are in PowerShell, another terminal on Windows. Open <b>Command Prompt</b> instead, and type the same line there.</p></details>
<details class="help"><summary>Is something else missing?</summary><p>Ask Ski. It looks at your computer, says what is missing, and changes nothing:</p>${command('ski doctor')}</details>`)}

${own('your-first-talk', 'Make your first talk', `
<ol class="steps">
<li><p>Make a folder for your talk. You can choose another name than <code>my-talk</code>, without spaces.</p>${command('ski new my-talk')}<p>The terminal answers with the place of the folder, often inside your own home folder.</p></li>
<li><p>Open it in the editor:</p>${command('ski edit my-talk')}<p>Your browser opens, with a short talk already in it. <b>Leave the terminal window open</b> while you work, because Ski runs there.</p></li>
<li><p>Click the title on the slide and type your own.</p></li>
<li><p>Press <b>+ Slide</b> at the bottom left. Give the new slide a title, then write in the box under it.</p></li>
<li><p>Click in <b>Notes</b> and write what you want to say. Only you see notes.</p></li>
</ol>
<figure><img src="assets/pictures/editor.png" alt="The editor: the slides in a list on the left, the slide in the middle with boxes for its title, words and notes, and the time on the right" width="1600" height="988" loading="lazy"><figcaption>The editor. It opens only on the computer that runs Ski.</figcaption></figure>
<p>There is no save button to press. Ski saves as you type, and <b>Saved</b> at the top says so.</p>
<p>Finished for today? Close the page, go to the terminal, hold <kbd>Ctrl</kbd> and press <kbd>C</kbd>. Tomorrow, open a terminal and type <code>ski edit my-talk</code> again.</p>`)}

${own('give-the-talk', 'Give the talk', `
<p>Press <b>Present</b> in the editor. Two windows open:</p>
<ul class="roomy"><li><b>Yours</b> has your notes, a clock, and the slides before and after.</li><li><b>The audience’s</b> has only the slide. Click that one and press <kbd>F</kbd> to fill the screen.</li></ul>
<p>If only one opens, your browser stopped the other. Press <b>Open the slides</b> in yours.</p>
<p>Press the right arrow <kbd>→</kbd> to move on, and the left arrow <kbd>←</kbd> to go back. Three more keys are good to know: <kbd>B</kbd> blanks the audience’s screen, <kbd>W</kbd> opens a whiteboard, and <kbd>C</kbd> shows every key.</p>
<p>You can also start without the editor, with this line in a terminal:</p>
${command('ski present my-talk')}
<p>Everything runs on your computer. There is no account, and your talk isn’t sent anywhere. <a href="present.html">Give the talk</a> has the rest.</p>`)}

${own('take-it-with-you', 'Take it with you', `
<p>This makes a copy of your talk that opens with a double-click, on a computer without Ski and without the internet:</p>
${command('ski pack my-talk')}
<p>Put the folder it makes on a USB stick, as your backup. Your notes are in it, so be careful who gets it.</p>`)}

${own('write', 'The text file behind it', `
<p>You can skip this part. The editor is all you need.</p>
<p>Your whole talk is one file with ordinary text: <code>talk.md</code>, in the folder you made. A few lines start with <code>::</code>, and those tell Ski what to do. If you like your own text editor better, change the file there. Both work on the same file.</p>
<div data-ski="pair" data-text="${esc(talk)}">${code('talk', talk)}</div>
${tableIn(R, 'Write')}
${md(section(R, 'Write').raw.split(/\n\n/).find((one) => one.startsWith('Lists, pictures'))?.replace(/, as in the picture at the top/, '') ?? '', R)}`)}

${own('then-what', 'Then what?', `
<ul class="roomy">
<li><a href="write.html">Write a talk</a> shows how to let a slide grow step by step, and how to keep time.</li>
<li><a href="show.html">Charts, code, pictures and demos</a> shows what else a slide can hold.</li>
<li><a href="fix.html">When something goes wrong</a> has the messages you can meet, and what to do.</li>
<li><a href="${REPO}/blob/main/MANUAL.md">The whole manual</a> is also in the editor, under <b>Help</b>.</li>
</ul>`)}`, { ski: true });
};
