package com.anonymous.tunehub.modules

import android.graphics.Color
import androidx.annotation.ColorInt

/** The launch animation's colours: src/theme/colors.ts, as plugins/withLaunchAnimation.js writes them */
internal data class LaunchAnimationColors(
  @ColorInt val background: Int,
  @ColorInt val rest: Int,
  @ColorInt val waveStart: Int,
  @ColorInt val waveEnd: Int,
) {
  companion object {
    fun fromHex(background: String, rest: String, waveStart: String, waveEnd: String) = LaunchAnimationColors(
      Color.parseColor(background),
      Color.parseColor(rest),
      Color.parseColor(waveStart),
      Color.parseColor(waveEnd),
    )
  }
}
