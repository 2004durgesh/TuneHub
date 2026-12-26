package com.anonymous.tunehub.modules

import android.annotation.SuppressLint
import android.content.Context
import android.view.ViewGroup
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.widget.FrameLayout
import androidx.core.view.doOnPreDraw

/**
 * The launch animation's view (LaunchAnimation), over the whole window. Its background covers the app until the
 * renderer's surface has its first frame, which then draws the background itself; it takes the taps meant for the app
 * underneath until it's gone.
 */
@SuppressLint("ViewConstructor")
internal class LaunchAnimationOverlay(
  context: Context,
  colors: LaunchAnimationColors,
  sizePx: Float,
  reduceMotion: Boolean,
) : FrameLayout(context) {
  private val renderer = LaunchAnimationRenderer(context, colors, sizePx, reduceMotion)

  init {
    setBackgroundColor(colors.background)
    isClickable = true
    contentDescription = "TuneHub"
    addView(renderer.view, LayoutParams(MATCH_PARENT, MATCH_PARENT))
  }

  /** Plays the animation once, then holds its last frame; `played` runs on the main thread */
  fun play(played: () -> Unit) {
    renderer.play(played)
  }

  /**
   * Runs `action` as the window next draws. React Native mounts in the frame's callbacks, which come before its
   * drawing, so by then what it was told to mount is in the window.
   */
  fun afterNextDraw(action: () -> Unit) {
    doOnPreDraw { action() }
    // A frame to draw even when nothing else changed
    invalidate()
  }

  /** Zooms toward the viewer as it fades, so the app shows through instead of cutting in, then removes itself */
  fun exit() {
    // The surface fades to show the app, so nothing may stay opaque under it
    background = null
    renderer.exit { (parent as? ViewGroup)?.removeView(this) }
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    renderer.release()
  }
}
