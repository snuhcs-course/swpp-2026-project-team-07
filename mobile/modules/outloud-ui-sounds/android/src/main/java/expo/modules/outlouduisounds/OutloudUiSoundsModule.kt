package expo.modules.outlouduisounds

import android.media.AudioAttributes
import android.media.SoundPool
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.net.URI
import java.util.concurrent.ConcurrentHashMap

/**
 * Short UI sounds through Android's SoundPool. Each sound is decoded once into memory, and play() starts it on
 * SoundPool's own audio thread straight from the JS call: no UI-thread hop, no seek, no MediaPlayer per sound.
 * Claude (Anthropic), 2026-12-06, after expo-audio's players played late or not at all on John's Galaxy.
 */
class OutloudUiSoundsModule : Module() {
  private val lock = Any()
  private var pool: SoundPool? = null
  private val soundIds = ConcurrentHashMap<String, Int>()
  private val loaded = ConcurrentHashMap<Int, Boolean>()
  private val lastStream = ConcurrentHashMap<String, Int>()
  private val loopVolume = ConcurrentHashMap<Int, Float>()
  private val fader = Handler(Looper.getMainLooper())

  private fun pool(): SoundPool = synchronized(lock) {
    pool ?: SoundPool.Builder()
      .setMaxStreams(6)
      .setAudioAttributes(
        AudioAttributes.Builder()
          // Media volume, like the app's other audio. No audio focus is requested, so music is not interrupted.
          .setUsage(AudioAttributes.USAGE_GAME)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          // Ask for the fast mixer path where the device offers it, so a sound starts sooner after play().
          .setFlags(AudioAttributes.FLAG_LOW_LATENCY)
          .build()
      )
      .build()
      .also { created ->
        created.setOnLoadCompleteListener { _, id, status -> if (status == 0) loaded[id] = true }
        pool = created
      }
  }

  override fun definition() = ModuleDefinition {
    Name("OutloudUiSounds")

    /** Load a sound once. `uri` is what Image.resolveAssetSource returns: a raw resource name in release builds, or a
     * file:// path. Returns false for anything else (a Metro http URL in development builds). */
    Function("load") { name: String, uri: String ->
      if (soundIds.containsKey(name)) return@Function true
      val context = appContext.reactContext ?: return@Function false
      val id = when {
        uri.startsWith("file://") -> pool().load(URI(uri).path, 1)
        uri.startsWith("/") -> pool().load(uri, 1)
        !uri.contains(":") -> {
          val res = context.resources.getIdentifier(uri, "raw", context.packageName)
          if (res == 0) return@Function false
          pool().load(context, res, 1)
        }
        else -> return@Function false
      }
      if (id == 0) return@Function false
      soundIds[name] = id
      true
    }

    /** Start a loaded sound now. Returns false if it is not decoded yet. */
    Function("play") { name: String, volume: Double ->
      val id = soundIds[name] ?: return@Function false
      if (loaded[id] != true) return@Function false
      val v = volume.toFloat().coerceIn(0f, 1f)
      val stream = pool().play(id, v, v, 1, 0, 1f)
      if (stream != 0) lastStream[name] = stream
      stream != 0
    }

    /** Start a loaded sound looping until stop() (Jaewon's swipe-back bed). Claude (Anthropic), 2026-12-12. */
    Function("loop") { name: String, volume: Double ->
      val id = soundIds[name] ?: return@Function false
      if (loaded[id] != true) return@Function false
      val v = volume.toFloat().coerceIn(0f, 1f)
      val stream = pool().play(id, v, v, 1, -1, 1f)
      if (stream != 0) {
        lastStream[name] = stream; loopVolume[stream] = v
        // Safety: a loop never outlives a swipe; stop it after 4 s even if the end call was missed.
        fader.postDelayed({ if (loopVolume.remove(stream) != null) { lastStream.remove(name, stream); pool?.stop(stream) } }, 4000)
      }
      stream != 0
    }

    /** End a looping sound with a short fade instead of a hard cut. setLoop(0) alone does not stop the loop on every
     * Android version (John's Galaxy kept repeating it), so the stream is always faded out and stopped. */
    Function("endLoop") { name: String ->
      val stream = lastStream.remove(name) ?: return@Function
      val v = loopVolume.remove(stream) ?: 0.12f
      pool?.setLoop(stream, 0)
      val steps = 12
      for (i in 1..steps) {
        fader.postDelayed({
          val level = v * (steps - i) / steps
          pool?.setVolume(stream, level, level)
          if (i == steps) pool?.stop(stream)
        }, (i * 30).toLong())
      }
    }

    /** Stop the latest play of a sound (the hold-to-redo charge). */
    Function("stop") { name: String ->
      val stream = lastStream.remove(name) ?: return@Function
      loopVolume.remove(stream)
      pool?.stop(stream)
    }

    OnDestroy {
      synchronized(lock) {
        pool?.release()
        pool = null
      }
      soundIds.clear()
      loaded.clear()
      lastStream.clear()
    }
  }
}
