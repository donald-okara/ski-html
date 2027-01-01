import { COFFEE, REPO } from '../docs';
import type { Page } from '../parts';
import { STARTS } from '../settings';

/** Filled in on the day the site goes live, in ../settings.ts. */
const since = STARTS ? `<p class="quiet">This page counts from ${STARTS}.</p>` : '';
const ask = (what: string) => `<p>Ask ${what} in <a href="${REPO}/issues">an issue on GitHub</a>. You need a GitHub account for that, and <b>everybody can read an issue</b>, so leave out anything private.</p>`;

// Each claim about Ski was checked in the code of this release. Where: see "Privacy, and where it was checked" in CONTENT.md.
export const privacy = (): Page => ({
  file: 'privacy.html', title: 'Privacy · Ski', says: 'What this site and the Ski tool do with your data. In short: they collect none.', kind: 'text',
  body: `<article class="prose"><h1>Privacy</h1>
<p class="lead">We collect nothing about you, on this site or in Ski. Here is what does happen, in full.</p>${since}

<h2 id="this-site">This website</h2>
<ul>
<li><b>No analytics, no ads, no account, and no cookies of ours.</b></li>
<li><b>Nothing from other websites.</b> The fonts, pictures and scripts come from the same place as the page.</li>
<li><b>One thing is kept in your browser, and only if you ask for it.</b> When you press the button for dusk or dawn, the site remembers your choice in your own browser, under the name <code>ski-site-look</code>. It is never sent. Clear the data of this site, and it is gone.</li>
<li><b>What you type on a page stays on that page.</b> Reload, and it is gone.</li>
<li><b>Links lead to other sites,</b> such as GitHub and npm. They have rules of their own.${COFFEE ? ` The link to Buy Me a Coffee is a plain link: that site hears from you only if you press it, and then <a href="https://www.buymeacoffee.com/privacy-policy">its own privacy policy</a> counts.` : ''}</li>
</ul>

<h3 id="the-host">The company that serves the pages</h3>
<p>The site is on Cloudflare Pages. To send you a page, Cloudflare has to handle your request. <a href="https://www.cloudflare.com/privacypolicy/">Its privacy policy</a> says that what it processes when people visit its customers’ sites may include IP addresses, information about the route of the traffic, and information about the system that asks.</p>
<p>Cloudflare has products that set cookies to protect a site, for example against bots. <a href="https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/">It lists them here</a>. We use none of its visitor statistics.</p>

<h2 id="ski">Ski on your computer</h2>
<p>Ski has no account, no analytics and no server of ours. Your talk is a text file in a folder of yours.</p>
<h3 id="who-can-open-it">Who can open your talk</h3>
<p><code>ski edit</code> and <code>ski present</code> start a small server for your own browser. It answers only on <code>127.0.0.1</code>, which means this computer. A phone or another computer on the same network can’t open it. The editor only takes changes from its own page, and only changes files in the folder of the talk.</p>
<h3 id="when-it-uses-the-internet">When Ski uses the internet</h3>
<ul>
<li><code>ski doctor</code> asks npm for the number of the newest version.</li>
<li><code>ski pack</code> fetches a picture if your talk names it by its web address, so the copy works without the internet. <b>Offline copy</b> in the editor doesn’t fetch it.</li>
<li>A picture with a web address is loaded from that site each time your browser shows the slide. Use pictures from your own computer to avoid that.</li>
<li>A theme or a demo made by somebody else is code. It can load things too, so use only ones you trust.</li>
</ul>
<h3 id="what-your-browser-keeps">What your browser keeps</h3>
<ul>
<li>The place in your talk and its clock, so that a closed window can come back. After 12 hours Ski no longer uses it.</li>
<li>The layout of your own window, such as the size of the notes.</li>
<li>Words you typed in the editor that aren’t in the file yet. They go when the file is saved.</li>
<li>Light or dusk, on a page of slides made for people who only watch.</li>
</ul>
<p>All of it stays on your computer.</p>
<h3 id="your-notes">Your notes</h3>
<ul>
<li>The audience’s window never shows them.</li>
<li>They are in <code>talk.md</code>, so anyone you give that file to can read them.</li>
<li><code>ski pack</code> puts them in the copy. <b>Offline copy</b> in the editor leaves them out, unless you ask.</li>
<li><b>Versions</b> in the editor are ordinary git commits on your computer, with your notes. Ski never sends them anywhere. They go along when you push your repository yourself.</li>
</ul>
<h3 id="assistants">If you use an AI assistant</h3>
<p>Ski’s skills are only text. But an assistant that reads your talk sends it to the company behind it, with your notes. Ski itself sends nothing.</p>

<h2 id="gradle-plugin">The Gradle plugin</h2>
<p>It draws your components on your computer, and writes the files in the folder you name. It sends nothing. Gradle downloads what it needs from the places in your build, such as Google, Maven Central and JitPack. Everybody who watches your talk sees what is on the screen, so use made-up data.</p>

<h2 id="downloads">Where you get Ski</h2>
<p>Ski comes from npm, and the Gradle plugin from JitPack. Like any server, they see the IP address that asks and what it downloads. What they keep is up to them: see <a href="https://docs.npmjs.com/policies/privacy">npm’s privacy policy</a> and <a href="https://jitpack.io">JitPack</a>.</p>

<h2 id="questions">Questions</h2>
${ask('about privacy')}
</article>`,
});

export const terms = (): Page => ({
  file: 'terms.html', title: 'Terms · Ski', says: 'What you may do with Ski, in plain words.', kind: 'text',
  body: `<article class="prose"><h1>Terms</h1>
<p class="lead">Ski is free, and it is yours to use, change and share. The licence says how.</p>${since}

<h2 id="the-licence">The licence</h2>
<p>Ski, its look and its Gradle plugin are under the <a href="${REPO}/blob/main/LICENSE">Apache License 2.0</a>. Copyright 2026 Donald Isoe. This page is a summary. If the two differ, the licence counts.</p>
<div class="may">
<div><h3>You may</h3><ul><li>Use Ski for anything, also at work</li><li>Copy it, change it and give it to others</li><li>Put it in something you sell</li></ul></div>
<div><h3>If you pass it on</h3><ul><li>Include a copy of the licence</li><li>Keep the copyright notices</li><li>Say which files you changed</li></ul></div>
</div>

<h2 id="your-talks">Your talks are yours</h2>
<p>What you write and draw belongs to you. Making it with Ski gives nobody else a right to it.</p>

<h2 id="sunguch">Sunguch</h2>
<p>Sunguch is free to reuse. Take the hare to your own slides, site or stickers, under the same Apache License 2.0 as the code. You may change the drawings and the colours too. Keep the licence with them, and say that you changed them.</p>

<h2 id="fonts">Fonts and other people’s work</h2>
<p>The fonts are Anybody, Onest and Martian Mono. They have a licence of their own, the <a href="https://openfontlicense.org">SIL Open Font License 1.1</a>. Ski also uses packages made by others, and each of those has its own licence.</p>

<h2 id="no-promises">No promises</h2>
<p>Ski comes as it is, without a guarantee of any kind. As far as the law allows, the people who make it aren’t responsible for damage that comes from using it. So try your talk before the day, and take an offline copy with you.</p>

<h2 id="names">Names</h2>
<p>The licence covers the work. It gives no right to use names or trademarks, except to say where the work came from.</p>

<h2 id="this-site">This website</h2>
<p>The words and pictures of this site are under the Apache License 2.0 too, like Ski. You may copy them, change them and share them, if you follow the same three rules. <a href="privacy.html">Privacy</a> says what the site does with your data.</p>

<h2 id="contributions">If you send a change</h2>
<p>By sending a change to Ski, you agree that it can be shared under the same licence. <a href="${REPO}/blob/main/CONTRIBUTING.md">How to help</a> has the details.</p>

<h2 id="questions">Questions</h2>
${ask('about these terms')}
</article>`,
});
