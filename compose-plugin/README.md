# Your Compose app on a slide

This Gradle plugin turns parts of your own app into demos for a Ski talk. You mark a composable, run one command, and write its name on a slide.

It works in Android apps and in Kotlin Multiplatform (KMP) apps with Compose Multiplatform. Your app stays as it is: the marker does nothing in it, and an ordinary build does none of this work.

![A slide with a title, some words and a phone that shows a garden app](images/slide.png)

## What you can get

| | What it is | Android-only app | KMP app |
| --- | --- | --- | --- |
| **Interactive component** | The real component, running in the slide. People can tap, type and scroll | No | Yes, if the module has a web target |
| **Video** | A short, silent recording of the component. It follows taps you set in advance | Yes | Yes |
| **Still** | One picture at a moment you choose, like a screenshot. Nothing moves or can be tapped. It shows in previews, and when the video can't play | Yes | Yes |

On a slide the interactive component is called `live`, and the video is called the clip.

**You get a video and a still if you say nothing.** The still is always made. You choose the rest in the module's `build.gradle.kts`, for all its demos:

```kotlin
ski {
    live = true       // also make the interactive version
}
```

Only want stills? Write `video = false` there. Then you don't need ffmpeg.

One demo can differ from the others. Say so in its marker, with `SkiChoice.Yes` or `SkiChoice.No`:

```kotlin
import ski.SkiChoice

@SkiDemo(
    name = "order-screen",
    title = "The order",
    alt = "A phone screen with bread to choose from",
    live = SkiChoice.Yes,
)
```

If you change your mind, export again. What you no longer want is taken out of the talk.

Why not interactive for Android-only apps? A slide is a web page, and code that is only for Android can't run in one. The video still shows the real component.

## Before you start

You need three things on your computer:

1. **Ski**, version 0.3.0 or later. That is the first one with phone frames. Ski needs Node 22 or newer. [How to install Ski](https://www.npmjs.com/package/ski-html#start) has the details. The same command also updates an older Ski:

   ```sh
   npm install -g ski-html
   ```

2. **ffmpeg**, for the videos. [Section 4](#4-export) shows how to install it. Type `ski doctor` to see if you have it.

3. **A talk to put the demos in.** This makes a folder called `my-talk`, with a `talk.md` in it. Make it before you export. Without a `talk.md` in the folder, the demos don't land where a talk looks for them.

   ```sh
   ski new my-talk
   ```

## 1. Add the plugin

You change three files. Open your project and do this once.

**`settings.gradle.kts`**, in the top folder. Add the `maven` line to both lists of places. Keep what is there already.

```kotlin
pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
        maven("https://jitpack.io")
    }
}

dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
        maven("https://jitpack.io")
    }
}
```

**`build.gradle.kts`**, in the top folder. Add the last line, beside the plugins you have.

```kotlin
plugins {
    // … the plugins you have …
    id("com.github.donald-okara.ski-html") version "v0.3.1" apply false
}
```

**`build.gradle.kts` of the module with your composables**, often `app`, `composeApp` or `shared`. Add the last line, without a version.

```kotlin
plugins {
    // … the plugins you have …
    id("com.github.donald-okara.ski-html")
}
```

Press **Sync** in Android Studio.

### For a KMP app

The module needs a desktop target, because that draws the stills and the videos. For the interactive version it needs a web target too, and `ski { live = true }`. Look for `kotlin { }` in the module's `build.gradle.kts`, and add the ones you don't have:

```kotlin
kotlin {
    jvm()
    @OptIn(org.jetbrains.kotlin.gradle.ExperimentalWasmDsl::class)
    wasmJs { browser() }   // only for the interactive version
}
```

Ski never adds a target by itself. If one is missing, it says which line to add. A library that has no web version stops the web target, and Ski then tells you its name. You still get the video and the still.

If your `settings.gradle.kts` says `RepositoriesMode.FAIL_ON_PROJECT_REPOS`, change it to `RepositoriesMode.PREFER_PROJECT`. Kotlin downloads its web tools from places that the strict setting refuses.

Put what you want to show in `src/commonMain`.

## 2. Mark a component

Write a small function without parameters, just as you do for a preview, and mark it. It can be private.

```kotlin
import ski.SkiDemo
import ski.SkiTouch

@SkiDemo(
    name = "plant-card",
    title = "Plant card",
    alt = "A card for a fern in the kitchen, with a low water bar and a Water button",
    seconds = 3.0,
    touches = [SkiTouch(at = 0.8, text = "Water")],
)
@Composable
private fun PlantCardDemo() = GardenTheme {
    var plant by remember { mutableStateOf(samplePlants[0]) }
    Surface { PlantCard(plant, onWater = { plant = plant.copy(water = 1f) }) }
}
```

This says: record for three seconds, and after 0.8 seconds tap the button with the word "Water".

You can also find the button by a test tag. Put the tag on the button in your component, and use `tag` instead of `text` in the marker:

```kotlin
import androidx.compose.ui.platform.testTag

// In the component, PlantCard
Button(onWater, Modifier.testTag("water-button")) { Text("Water") }

// In the marker
touches = [SkiTouch(at = 0.8, tag = "water-button")],
```

A tag is the best practice. A `text` must be exactly what is on the screen, so it stops working when you change the words or the language. Tags you already have for your UI tests work as they are.

Both still work when you move things around. If there are several with the same text or tag, Ski takes the first. So in a list, give each row its own tag, such as `Modifier.testTag("water-${plant.name}")`.

**Always use made-up data,** as in a preview. Everybody in the room will see it. A view model, a login or the network won't work here either, so pass plain values.

**Use your own theme,** `GardenTheme` in this example. Without it the colours and the letters are not yours.

## 3. Mark a full screen

Add `fullScreen = true`. The screen is drawn as on a phone, and Ski puts a phone around it on the slide.

```kotlin
@SkiDemo(
    name = "garden-screen",
    title = "The garden",
    alt = "A phone screen called Today, with five plants and how much water each one has",
    fullScreen = true,
    seconds = 6.0,
    touches = [
        SkiTouch(at = 0.8, tag = "show-Thirsty"),
        SkiTouch(at = 2.0, text = "Water"),
    ],
)
@Composable
private fun GardenScreenDemo() = GardenTheme { GardenScreen(samplePlants) }
```

To scroll or swipe, add a `path`: where the finger starts and ends, as across and down, from 0 to 1.

```kotlin
SkiTouch(at = 0.5, tag = "plants", path = [0.5, 0.8, 0.5, 0.2], lasts = 0.4)   // moves up
```

## 4. Export

In a terminal, in the top folder of your app:

```sh
./gradlew skiExport --to path/to/my-talk
```

`path/to/my-talk` is the folder of your talk, the one with `talk.md`. A full path is safest, because a short one starts from the folder you are in now. To see the full path, type `pwd` in the folder of the talk. The demos go in its `artifacts` folder. Any other folder works too, and then they go straight in it.

To export only one demo: `./gradlew skiExport --demo plant-card --to path/to/my-talk`

The videos need **ffmpeg**, a free program. Without it you still get the stills. Ski looks for it at the start of every export, and says how to install it before the long wait:

| | |
| --- | --- |
| Mac | `brew install ffmpeg` |
| Windows | `winget install ffmpeg` |
| Linux | `sudo apt install ffmpeg` |

The first export takes a few minutes, because Gradle gets what it needs from the internet. After that, the small sample here takes about 20 seconds. The interactive version takes a minute or two more each time, and is only made when you [ask for it](#what-you-can-get).

At the end Ski says what each demo got, and what to do next:

```
3 demos ready

garden-dark     video, still   in a Pixel 8
garden-screen   video, still   in a Pixel 8
plant-card      video, still   no phone

In /home/you/talks/my-talk/artifacts

Next
  On a slide in talk.md:   :: demo garden-dark
  To see the talk:         ski present /home/you/talks/my-talk
```

This is what you get:

| In `artifacts/` | What it is | Keep it in git? |
| --- | --- | --- |
| `plant-card/still.png` | The still | Yes |
| `plant-card/clip.mp4` | The video | Yes |
| `plant-card/artifact.json` | Its title, its size, and which of the three it has | Yes |
| `_live/` | The interactive version of all demos in one app, about 15 MB | No, you can make it again |

## 5. Put it on a slide

In `talk.md`:

```
:: scene A garden in your pocket
The whole app fits in one hand.
:: demo garden-screen
```

Or in the editor (`ski edit my-talk`): press **+ Add**, then **Demo**, and choose it by name.

| Write | To get |
| --- | --- |
| `:: demo garden-screen` | The video |
| `:: demo garden-screen live` | The interactive component. If it doesn't start, the video plays |
| `:: demo garden-screen still` | The still |

After the name you can also choose the phone: `pixel-8`, `galaxy-s26`, `iphone-17`, `pixel-fold` or `no-frame`. For example `:: demo garden-screen live iphone-17`. A full screen gets a Pixel 8 if you say nothing. A small component gets no phone unless you ask.

With one phone and some words on a slide, the words go beside the phone.

Then look at it: `ski present my-talk`. You can use the interactive one from your own window too, and it happens on the slides.

## Everything you can say in the marker

| | What it does | If you leave it out |
| --- | --- | --- |
| `name` | What you write after `:: demo`. Small letters, digits and dashes | You need it |
| `title` | What people see it called | You need it |
| `alt` | What the still shows, for people who can't see it | You need it |
| `fullScreen` | A whole phone screen, 412 by 915 dp | A component |
| `width`, `height` | The size in dp. Set `height` when something opens over the component, such as a menu | As big as it needs, and at most 412 wide. With only a `height`, it is 412 wide |
| `seconds` | How long the video is | 4 |
| `stillAt` | The moment of the still, in seconds. Useful when something fades in first | 0 |
| `dark` | As if the phone is set to dark | Light |
| `touches` | What the finger does: `at`, `text` or `tag`, and for a movement `path` and `lasts` | Nothing moves by itself |
| `video` | If this demo gets a video: `SkiChoice.Yes` or `SkiChoice.No` | As the module says, and that is yes |
| `live` | The same for the interactive version | As the module says, and that is no |

In the module's `build.gradle.kts` you can add this, but most people need none of it:

```kotlin
ski {
    live = true                        // also make the interactive version
    video = false                      // only stills
    variant = "freeDebug"              // for an Android app with several variants
    ffmpeg = "/path/to/ffmpeg"         // if Ski can't find it
}
```

## When something goes wrong

Read the first message that starts with "Ski" or that is about your demo. It says what to do next.

**"Plugin was not found".** The `maven` line has to be in both lists in `settings.gradle.kts`, and the version starts with a `v`. The very first time a version is used, JitPack may still be making it. Try again after a few minutes.

**"Can't see the Android plugin", or the Kotlin one.** The line with `apply false` is missing from the `build.gradle.kts` in the top folder.

**A demo could not be drawn.** The others are still exported. At the end you see its name, its function and file, and the reason. The whole error is in a file, and the message says where. When you have corrected it, `--demo` exports only that one again.

**A touch finds nothing.** The message lists the words and tags that were on the screen at that moment. Copy one of them. If the thing comes later, make `at` bigger.

**The colours or the letters are wrong.** Put your own theme around the component, as in the preview.

**The still is empty.** Something fades in or loads first. Set `stillAt` to a later moment.

**Live is off in the editor.** The editor says why. "Not chosen" means that nobody asked for it: add `ski { live = true }` and export again. For an Android-only app it can't be done. For anything else, read what the export says at the end.

**There is no video.** If you chose `video = false`, take that out. Otherwise, install ffmpeg and run the same command again. If Ski doesn't find it, name it with `FFMPEG=/path/to/ffmpeg` before the command. In Android Studio, use `ski { ffmpeg = "…" }`.

**It says it needs a newer Java.** Android apps need Java 21 for the drawing, and an app that is built for a newer one needs that. Ski looks for it on your computer first. If it finds none: in Android Studio, open **Settings, Build Tools, Gradle** and choose another JDK there. In a terminal, set `JAVA_HOME`.

**An error in one of your own tests.** In an Android app, Gradle also compiles the unit tests of the module on the way. They have to compile, but they don't run.

**The letters differ a little from the phone.** A KMP app without a font of its own uses the one of the computer that draws it. Put the font in your app's resources, and it is the same everywhere.

**The interactive version has empty boxes instead of letters.** In the browser there are only Roboto and emoji. Other scripts, such as Arabic or Chinese, need their font in your app's resources. With Compose Multiplatform 1.10, emoji are boxes too, and 1.12 shows them.

## What it works with

| | Oldest | Newest | |
| --- | --- | --- | --- |
| Gradle | 8.14.3 | 9.9.4 | |
| Android Gradle plugin | 8.13.0 | 9.5.1 | |
| Kotlin | 2.2.20 | 2.4.20 | |
| Compose for Android, the BOM | 2025.09.00 | 2026.03.01 | Android apps |
| Compose Multiplatform | 1.10.3 | 1.12.1 | KMP apps |
| Java | 21 | 25 | Gradle itself can run on 17 |

These two sets, all the oldest and all the newest, were tested on a Mac. What is between them should work. Older ones don't.

## Good to know

- **The files are the same each time.** Two exports of the same code give the same stills and videos.
- **Nothing is sent anywhere.** The components are drawn on your computer, without a phone or an emulator. Gradle downloads its libraries, and that is all.
- **The room at the top** of a full screen is for the clock and the camera. Ski draws those on the slide, so one export fits every phone. The screen always has the shape of the export, 412 by 915. Real phones differ a little.
- **Two apps in one talk** work. Export each of them to the same talk. Their demos need different names.
- **A copy from `ski pack`** plays the video, because browsers don't run the interactive version from a file.
- **To take the plugin out,** remove the lines from step 1 and the markers.

## The samples

`samples/garden` is a small Android-only app with a library module, `seeds`, and `samples/bakery` is a KMP app with a web target. Everything in them is made up. The pictures here come from them.

## Work on the plugin itself

To try a change before it is released, put the plugin in a folder on your computer. In this folder:

```sh
./gradlew publishAllPublicationsToFolderRepository -PskiMaven=/path/to/a/folder -PskiVersion=v0.3.1
```

In the app you try it with, write `maven("/path/to/a/folder")` in place of `maven("https://jitpack.io")`, in both lists. The rest of this guide stays the same.

- `marker` is the annotation, `plugin` is the Gradle plugin, and `render-android` and `render-desktop` draw the frames.
- `./gradlew test` runs the tests. The samples are for the rest: `./gradlew skiExport --to /some/folder -PskiMaven=/path/to/a/folder` in one of them.
- Android has no public way to draw a ripple the same each time. The one hidden setting that Ski needs is in `HiddenAndroid.kt`, and it says so if a new Android version takes it away.
