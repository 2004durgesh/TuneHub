package com.anonymous.tunehub.modules

import android.content.Context
import android.provider.Settings

/** The system's "Remove animations" (animator duration scale 0) */
internal fun Context.areAnimatorsDisabled(): Boolean =
  Settings.Global.getFloat(contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
