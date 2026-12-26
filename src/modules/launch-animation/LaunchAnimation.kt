package com.anonymous.tunehub.modules

import android.app.Activity
import android.os.Handler
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import kotlin.math.min

/**
 * The launch animation, drawn from the activity's first frame instead of once the JS bundle has loaded. MainActivity
 * shows it with the colours of src/theme/colors.ts (plugins/withLaunchAnimation.js); JS finishes it
 * (LaunchAnimationModule) when the app is ready, and it leaves once it has played and the app has drawn under it.
 * Everything here runs on the main thread, which owns this state.
 */
object LaunchAnimation {
  // Leaves after this even if JS never finishes it (a bundle that failed to load), so nothing hides behind it
  private const val UNFINISHED_EXIT_MS = 8000L
  private val main = Handler(Looper.getMainLooper())
  private var shown = false
  private var overlay: LaunchAnimationOverlay? = null
  private var played = false
  private var finishRequested = false
  private var appDrawn = false

  /** Once per process: a recreated activity (a theme or locale change) keeps the app as it is */
  fun show(activity: Activity, background: String, rest: String, waveStart: String, waveEnd: String) {
    if (shown) return
    shown = true
    val metrics = activity.resources.displayMetrics
    val size = min(min(metrics.widthPixels, metrics.heightPixels) * 0.55f, 300 * metrics.density)
    val colors = LaunchAnimationColors.fromHex(background, rest, waveStart, waveEnd)
    val added = LaunchAnimationOverlay(activity, colors, size, activity.areAnimatorsDisabled())
    // The activity went away under it
    added.addOnAttachStateChangeListener(object : View.OnAttachStateChangeListener {
      override fun onViewAttachedToWindow(view: View) = Unit
      override fun onViewDetachedFromWindow(view: View) {
        if (overlay === view) overlay = null
      }
    })
    // Over the whole window, so React Native's later setContentView can't replace it
    (activity.window.decorView as ViewGroup).addView(added, ViewGroup.LayoutParams(MATCH_PARENT, MATCH_PARENT))
    overlay = added
    added.play(::onPlayed)
  }

  fun finish() {
    if (finishRequested) return
    finishRequested = true
    // Leaving before the app has drawn faded the animation over an empty window and cut the app in at the end
    overlay?.afterNextDraw {
      appDrawn = true
      if (played) exit()
    }
  }

  private fun onPlayed() {
    played = true
    if (appDrawn) exit() else main.postDelayed(::exit, UNFINISHED_EXIT_MS)
  }

  private fun exit() {
    val leaving = overlay ?: return
    overlay = null
    leaving.exit()
  }
}
