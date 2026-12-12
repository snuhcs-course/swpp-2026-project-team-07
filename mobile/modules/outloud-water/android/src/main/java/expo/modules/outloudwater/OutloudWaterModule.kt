package expo.modules.outloudwater

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.views.ExpoView
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.sin

/**
 * The water drop's rippling edge, drawn straight onto the hardware canvas.
 * Claude (Anthropic), 2026-12-12: react-native-svg on Android draws every changed path into a new full-screen bitmap on
 * the UI thread and uploads it to the GPU, twice per frame for the drop's two edges; on John's Galaxy that showed up as
 * slow UI-thread frames and slow bitmap uploads. The shape is the same as design/waterDrop.ts waterPath (84 points,
 * waterRadiusAt); only the drawing moved.
 */
class OutloudWaterModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("OutloudWater")
    View(WaterEdgeView::class) {
      Prop("ox") { view: WaterEdgeView, v: Double -> view.ox = v.toFloat(); view.invalidate() }
      Prop("oy") { view: WaterEdgeView, v: Double -> view.oy = v.toFloat(); view.invalidate() }
      Prop("r") { view: WaterEdgeView, v: Double -> view.r = v.toFloat(); view.invalidate() }
      Prop("amp") { view: WaterEdgeView, v: Double -> view.amp = v.toFloat(); view.invalidate() }
      Prop("ph") { view: WaterEdgeView, v: Double -> view.ph = v.toFloat(); view.invalidate() }
      Prop("fill") { view: WaterEdgeView, v: Double -> view.paint.color = v.toLong().toInt(); view.invalidate() }
    }
  }
}

class WaterEdgeView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var ox = 0f
  var oy = 0f
  var r = 0f
  var amp = 0f
  var ph = 0f
  val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
  private val path = Path()
  private val density = context.resources.displayMetrics.density

  init { setWillNotDraw(false) }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (r <= 0f) return
    path.reset()
    val n = POINTS
    for (i in 0 until n) {
      val t = i.toDouble() / n * PI * 2
      val rr = max(0.0, r + amp * (0.62 * sin(6 * t + ph) + 0.38 * sin(3 * t - ph * 1.4)))
      val x = ((ox + rr * cos(t)) * density).toFloat()
      val y = ((oy + rr * sin(t)) * density).toFloat()
      if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
    }
    path.close()
    canvas.drawPath(path, paint)
  }

  companion object { const val POINTS = 84 }
}
