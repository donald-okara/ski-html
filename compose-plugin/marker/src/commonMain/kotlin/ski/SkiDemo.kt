package ski

/**
 * Marks a composable as a demo for a Ski slide. Put it on a function with no parameters, next to your previews:
 *
 * ```
 * @SkiDemo(
 *     name = "like-button",
 *     title = "Like button",
 *     alt = "A round button with a heart",
 *     touches = [SkiTouch(at = 1.0, text = "Like")],
 * )
 * @Composable
 * private fun LikeButtonDemo() = AppTheme { LikeButton() }
 * ```
 *
 * Then run `./gradlew skiExport --to path/to/my-talk/artifacts`. Use made-up data only, as in a preview.
 * The marker does nothing in your app.
 *
 * @property name What you write on the slide, after `:: demo`. Small letters, digits and dashes.
 * @property title What people see it called.
 * @property alt What the still shows, for people who can't see it.
 * @property fullScreen Draws it as a whole phone screen, with room for the status bar and the gesture bar.
 * @property width In dp. 0 is as wide as the content, and never wider than a common phone, 412. With a [height] it is 412.
 * @property height In dp. 0 is as tall as the content. Set it when something opens over the content, such as a sheet.
 * @property seconds How long the video is.
 * @property stillAt The moment of the video that becomes the still, in seconds.
 * @property dark Draws it as if the phone is set to dark.
 * @property touches What a finger does in the video.
 * @property video If this one gets a video, when that should differ from the rest of the module. There always is a still.
 * @property live The same for the live version, which runs in the slide. It needs a web target.
 */
@Retention(AnnotationRetention.RUNTIME)
@Target(AnnotationTarget.FUNCTION)
@MustBeDocumented
public annotation class SkiDemo(
    val name: String,
    val title: String,
    val alt: String,
    val fullScreen: Boolean = false,
    val width: Int = 0,
    val height: Int = 0,
    val seconds: Double = 4.0,
    val stillAt: Double = 0.0,
    val dark: Boolean = false,
    val touches: Array<SkiTouch> = [],
    val video: SkiChoice = SkiChoice.AsModule,
    val live: SkiChoice = SkiChoice.AsModule,
)

/** What one [SkiDemo] says about a video or a live version. */
public enum class SkiChoice {
    /** What `ski { }` in the module's build file says. Without that: a video, and nothing live. */
    AsModule,
    Yes,
    No,
}

/**
 * One touch in the video of a [SkiDemo]. It finds its place by [tag] or by [text], so it still works when the layout changes.
 *
 * With only [at] it is a tap in the middle. With a [path] the finger moves: pairs of across and down, each from 0 to 1
 * inside the thing it touches. `[0.5, 0.8, 0.5, 0.2]` moves up.
 *
 * @property at When it starts, in seconds.
 * @property tag The `Modifier.testTag` of the thing to touch.
 * @property text Or the words on it, exactly as they show.
 * @property path Where the finger goes, if it moves.
 * @property lasts How long the finger stays down, in seconds.
 */
@Retention(AnnotationRetention.RUNTIME)
@Target
@MustBeDocumented
public annotation class SkiTouch(
    val at: Double,
    val tag: String = "",
    val text: String = "",
    val path: DoubleArray = [],
    val lasts: Double = 0.1,
)
