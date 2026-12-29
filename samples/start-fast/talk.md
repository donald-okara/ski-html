:: time 10

:: scene Make it start fast
:: pose hello
Four small changes that took three seconds off an app’s first screen

:: say
This is a sample. The app and every number in it are made up.
Press N for notes, D for dusk and C for every key.

:: scene Where the time goes
:: pose explain
- Loading code nobody needs yet

:: say
Each of these is one step. The newest one glows.

:: beat
- Waiting for the network before drawing

:: say
Ask who has done this. Everyone has.

:: beat
- Doing the same work twice

:: say
This is the one people miss.
We found eleven reads of the settings before the first screen. One was enough.

:: scene What would you try first?
:: pose think
:: line I would start with a stopwatch.
You have one afternoon, and one slow app.

:: say
Give the room twenty seconds.

:: beat
:: pose point
**Measure it.** Guessing cost us two weeks.

:: say
Say it slowly.

:: scene Version 1.3 starts three times faster
:: mascot off
```chart
type: bar
unit: s
1.0: 4.4
1.1: 3.9
1.2: 2.6
1.3: 1.4
highlight: 1.3
note: Seconds to the first screen, by version. Sample data.
```

:: say
Only the last bar glows, because it is the one to remember.

:: scene Old phones gain the most
:: mascot off
```chart
type: line
unit: s
x: 1.0, 1.1, 1.2, 1.3
Old phone: 6.8, 6.1, 4.2, 2.3
New phone: 3.6, 3.2, 2.1, 1.1
note: Seconds to the first screen, by version. Sample data.
```

:: say
Follow the top line. The people with the oldest phones waited the longest.

:: scene Draw first, load second
:: mascot off
```js start.js "The screen never waits" {5}
import { draw } from './screen';

// Show something first. Load the rest after.
draw(savedScreen());
const fresh = await load('/home');
draw(fresh);
```

:: say
The words after the three marks name the file, add a note and light up line 5.

:: scene The change itself was small
:: pose typing
Two lines moved, and one was deleted.

:: say
Finding the lines took a week. Moving them took a minute.

:: scene
:: mascot off
```chart
type: number
title: Time to the first screen in version 1.3
value: 1.4
unit: s
note: Version 1.0 took 4.4 seconds. Sample data.
```

:: say
Let people look at it before you explain it.

:: scene Nobody expected this part
:: pose surprised
People opened the app twice as often.

:: beat
:: pose celebrate
And they stopped writing to ask if it was broken.

:: scene Try it on your own app
:: pose goodbye
The slides, the code and the checklist.

:: qr https://example.com/start-fast

:: say
Leave this up for questions. Press B for a blank screen.
