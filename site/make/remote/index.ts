// The teaser for Ski Remote. All of it is in this folder: the words are here, the phone is in phone.tsx, and how it
// looks is in remote.css. When the app is out, change the words here. To take the teaser off the site, set SHOW to false.
export const SHOW = true;

/** The screen on the home page. */
export const remoteOnHome = () => (SHOW ? `<section class="in one remote" id="remote" data-gate="Coming soon" data-pose="surprised" aria-labelledby="in-your-hand">
  <div class="words"><p class="soon">Coming soon</p><h2 id="in-your-hand">Soon, your phone moves the slides</h2>
  <p>Ski Remote is an Android app for talks made in Ski, with your notes and the time in your hand. It isn’t out yet: what you see is the design.</p></div>
  <div data-ski="remote"><noscript><p>On the phone: your notes, the time, and two buttons, Back and Next.</p></noscript></div>
</section>` : '');

/** One line for the guide about giving a talk. */
export const remoteInGuide = () => (SHOW ? '<p class="soon-line"><b class="soon">Coming soon</b> Ski Remote, an Android app that moves your slides and shows your notes. <a href="index.html#remote">See the design</a>.</p>' : '');
