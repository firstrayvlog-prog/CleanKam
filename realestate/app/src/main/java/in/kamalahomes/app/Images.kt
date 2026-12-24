package `in`.kamalahomes.app

import android.content.Context
import android.graphics.*
import android.net.Uri
import android.media.ExifInterface
import java.io.ByteArrayOutputStream
import kotlin.math.max
import kotlin.math.min

/** Re-encoding also strips the GPS position that phone cameras write into photos. */
object Images {
    const val MAX_PHOTO = 220_000
    const val MAX_THUMB = 40_000

    fun load(ctx: Context, uri: Uri): Pic? = runCatching {
        val bytes = ctx.contentResolver.openInputStream(uri)!!.use { it.readBytes() }
        val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, o)
        o.inSampleSize = max(1, Integer.highestOneBit(max(1, max(o.outWidth, o.outHeight) / 1280)))
        o.inJustDecodeBounds = false
        val raw = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, o)!!
        val turn = when (ExifInterface(bytes.inputStream()).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1)) {
            ExifInterface.ORIENTATION_ROTATE_90 -> 90f
            ExifInterface.ORIENTATION_ROTATE_180 -> 180f
            ExifInterface.ORIENTATION_ROTATE_270 -> 270f
            else -> 0f
        }
        Pic(squeeze(raw, 1280, turn, MAX_PHOTO))
    }.getOrNull()

    fun thumb(p: Pic): Pic = Pic(squeeze(BitmapFactory.decodeByteArray(p.bytes, 0, p.bytes.size), 480, 0f, MAX_THUMB))

    private fun squeeze(src: Bitmap, side: Int, turn: Float, limit: Int): ByteArray {
        var target = side
        while (true) {
            val s = min(1f, target.toFloat() / max(src.width, src.height))
            val b = Bitmap.createBitmap(src, 0, 0, src.width, src.height, Matrix().apply { postScale(s, s); postRotate(turn) }, true)
            for (q in intArrayOf(82, 70, 55, 40)) {
                val out = ByteArrayOutputStream().also { b.compress(Bitmap.CompressFormat.JPEG, q, it) }
                if (out.size() <= limit || target < 200) return out.toByteArray()
            }
            target = target * 3 / 4
        }
    }
}
