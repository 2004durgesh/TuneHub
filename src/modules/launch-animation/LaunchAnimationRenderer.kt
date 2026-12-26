package com.anonymous.tunehub.modules

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PathMeasure
import android.graphics.PixelFormat
import android.graphics.PorterDuff
import android.graphics.Shader
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.view.Choreographer
import android.view.SurfaceHolder
import android.view.SurfaceView
import android.view.animation.PathInterpolator

/**
 * Draws the launch animation (LaunchAnimationOverlay) on a thread of its own, into a SurfaceView the system composites
 * without the main thread: React Native mounts the app on the main thread meanwhile, and a main-thread animation
 * stutters while it does. The background, the glyph and the exit are all drawn into the surface.
 *
 * The glyph is the app icon's wave (assets/icon-source/glyph.svg, in its 1024 viewport): the two rests draw outward,
 * then the wave draws across. Its state is the render thread's, apart from the surface, which the main thread's
 * callbacks hand over under `lock`.
 */
internal class LaunchAnimationRenderer(
  context: Context,
  private val colors: LaunchAnimationColors,
  private val sizePx: Float,
  private val reduceMotion: Boolean,
) {
  val view = SurfaceView(context).apply {
    // Above the window, so it covers React Native's views; translucent, so the app shows through as it fades
    setZOrderOnTop(true)
    holder.setFormat(PixelFormat.TRANSLUCENT)
  }

  private val thread = HandlerThread("LaunchAnimation").apply { start() }
  private val render = Handler(thread.looper)
  private val main = Handler(Looper.getMainLooper())
  private val lock = Any()
  private var surface: SurfaceHolder? = null
  private var width = 0
  private var height = 0

  private val restPaint = stroke().apply { color = colors.rest }
  private val wavePaint = stroke().apply {
    shader = LinearGradient(300f, 0f, 724f, 0f, colors.waveStart, colors.waveEnd, Shader.TileMode.CLAMP)
  }
  private val rests = listOf(line(260f, 168f), line(764f, 856f))
  private val wave = PathMeasure(
    Path().apply {
      moveTo(300f, 512f)
      cubicTo(335f, 342f, 371f, 342f, 406f, 512f)
      cubicTo(441f, 682f, 477f, 682f, 512f, 512f)
      cubicTo(547f, 342f, 583f, 342f, 618f, 512f)
      cubicTo(653f, 682f, 689f, 682f, 724f, 512f)
    },
    false,
  )
  private val segment = Path()
  private val restEasing = PathInterpolator(0.3f, 0f, 0.2f, 1f)
  private val waveEasing = PathInterpolator(0.6f, 0f, 0.2f, 1f)
  private val exitEasing = PathInterpolator(0.65f, 0f, 0.35f, 1f)
  private var startedAt = 0L
  private var exitRequested = false
  private var exitStartedAt = 0L
  private var onPlayed: (() -> Unit)? = null
  private var onExited: (() -> Unit)? = null
  private var frameScheduled = false
  private val frame = Choreographer.FrameCallback { now -> drawFrame(now) }

  init {
    view.holder.addCallback(object : SurfaceHolder.Callback {
      override fun surfaceCreated(holder: SurfaceHolder) = Unit

      override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
        synchronized(lock) {
          surface = holder
          this@LaunchAnimationRenderer.width = width
          this@LaunchAnimationRenderer.height = height
        }
        render.post { scheduleFrame() }
      }

      // Waits for a frame being drawn, since the surface can't be used once this returns
      override fun surfaceDestroyed(holder: SurfaceHolder) {
        synchronized(lock) { surface = null }
      }
    })
  }

  /** Plays the animation once, then holds its last frame; `played` runs on the main thread */
  fun play(played: () -> Unit) {
    render.post {
      onPlayed = played
      scheduleFrame()
    }
  }

  /** Zooms toward the viewer as it fades, so the app shows through instead of cutting in; `exited` runs on main */
  fun exit(exited: () -> Unit) {
    render.post {
      onExited = exited
      exitRequested = true
      scheduleFrame()
    }
  }

  fun release() {
    thread.quitSafely()
  }

  private fun scheduleFrame() {
    if (frameScheduled) return
    frameScheduled = true
    Choreographer.getInstance().postFrameCallback(frame)
  }

  private fun drawFrame(now: Long) {
    frameScheduled = false
    // The clock starts with the first frame on screen; surfaceChanged schedules the next one
    if (!draw(now)) return
    val playing = if (reduceMotion) 1f else progress(now - startedAt, 0L, PLAY_NANOS)
    val exiting = if (exitRequested) progress(now - exitStartedAt, 0L, EXIT_NANOS) else 0f
    if (playing >= 1f) {
      onPlayed?.let { played -> main.post { played() } }
      onPlayed = null
    }
    if (exiting >= 1f) {
      onExited?.let { exited -> main.post { exited() } }
      onExited = null
    } else if (playing < 1f || exitRequested) {
      scheduleFrame()
    }
  }

  /** Draws the frame for `now`; false when there's no surface to draw on yet */
  private fun draw(now: Long): Boolean {
    synchronized(lock) {
      val holder = surface ?: return false
      val canvas = lockCanvas(holder) ?: return false
      if (startedAt == 0L) startedAt = now
      if (exitRequested && exitStartedAt == 0L) exitStartedAt = now
      val elapsed = if (reduceMotion) PLAY_NANOS else now - startedAt
      val exit =
        if (exitRequested) exitEasing.getInterpolation(progress(now - exitStartedAt, 0L, EXIT_NANOS)) else 0f
      val alpha = ((1f - exit) * 255).toInt()
      try {
        canvas.drawColor(withAlpha(colors.background, alpha), PorterDuff.Mode.SRC)
        val zoom = if (reduceMotion) 1f else 1f + 0.6f * exit
        canvas.scale(zoom, zoom, width / 2f, height / 2f)
        canvas.translate((width - sizePx) / 2f, (height - sizePx) / 2f)
        canvas.scale(sizePx / VIEWPORT, sizePx / VIEWPORT)
        restPaint.color = withAlpha(colors.rest, alpha)
        val rest = restEasing.getInterpolation(progress(elapsed, REST_FROM, REST_TO))
        rests.forEach { drawTrimmed(canvas, it, rest, restPaint) }
        wavePaint.alpha = alpha
        drawTrimmed(canvas, wave, waveEasing.getInterpolation(progress(elapsed, WAVE_FROM, WAVE_TO)), wavePaint)
      } finally {
        holder.unlockCanvasAndPost(canvas)
      }
      return true
    }
  }

  private fun drawTrimmed(canvas: Canvas, path: PathMeasure, fraction: Float, paint: Paint) {
    if (fraction <= 0f) return
    segment.rewind()
    path.getSegment(0f, path.length * fraction, segment, true)
    canvas.drawPath(segment, paint)
  }

  // A software canvas: a hardware one hands each frame to Android's RenderThread, which can still be drawing when the
  // overlay comes off after the exit and crash tearing the surface down (SIGSEGV in eglDestroySurface)
  private fun lockCanvas(holder: SurfaceHolder): Canvas? {
    try {
      return holder.lockCanvas()
    } catch (e: IllegalStateException) {
      // The surface went away between the check and the lock
      return null
    }
  }

  private companion object {
    const val VIEWPORT = 1024f
    const val REST_FROM = 67_000_000L
    const val REST_TO = 300_000_000L
    const val WAVE_FROM = 167_000_000L
    const val WAVE_TO = 700_000_000L
    // A beat after the wave lands, so it reads as finished before it leaves
    const val PLAY_NANOS = 950_000_000L
    const val EXIT_NANOS = 550_000_000L

    fun progress(elapsed: Long, from: Long, to: Long) = ((elapsed - from).toFloat() / (to - from)).coerceIn(0f, 1f)

    fun withAlpha(color: Int, alpha: Int) =
      Color.argb(Color.alpha(color) * alpha / 255, Color.red(color), Color.green(color), Color.blue(color))

    fun stroke() = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeWidth = 64f
      strokeCap = Paint.Cap.ROUND
    }

    fun line(from: Float, to: Float) = PathMeasure(Path().apply { moveTo(from, 512f); lineTo(to, 512f) }, false)
  }
}
