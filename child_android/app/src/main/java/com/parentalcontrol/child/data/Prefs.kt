package com.parentalcontrol.child.data

import android.content.Context
import androidx.core.content.edit
import com.parentalcontrol.child.core.rules.LockState

/** Small persisted values: pairing, lock state and the last config from the server. */
class Prefs(context: Context) {
    private val sp = context.getSharedPreferences("guard", Context.MODE_PRIVATE)

    var deviceToken: String?
        get() = sp.getString("deviceToken", null)
        set(v) = sp.edit { putString("deviceToken", v) }

    var deviceId: String?
        get() = sp.getString("deviceId", null)
        set(v) = sp.edit { putString("deviceId", v) }

    var childName: String?
        get() = sp.getString("childName", null)
        set(v) = sp.edit { putString("childName", v) }

    val isPaired: Boolean get() = deviceToken != null

    /** Raw JSON of the last GET /device/config, so rules survive restarts and offline periods. */
    var configJson: String?
        get() = sp.getString("configJson", null)
        set(v) = sp.edit { putString("configJson", v) }

    var pushToken: String?
        get() = sp.getString("pushToken", null)
        set(v) = sp.edit { putString("pushToken", v) }

    /** Hash of the last app list sent, so it's only re-sent when apps change. */
    var appsHash: Int
        get() = sp.getInt("appsHash", 0)
        set(v) = sp.edit { putInt("appsHash", v) }

    var lockState: LockState
        get() = LockState(sp.getBoolean("manualLock", false), sp.getLong("overrideUntil", 0))
        set(v) = sp.edit {
            putBoolean("manualLock", v.manualLock)
            putLong("overrideUntil", v.overrideUntil)
        }

    /** Limits already reported today, as "date|scope", so each limit alerts once per day. */
    fun markLimitReported(key: String): Boolean {
        val reported = sp.getStringSet("limitsReported", emptySet())!!
        if (key in reported) return false
        val today = key.substringBefore('|')
        val kept = reported.filter { it.startsWith("$today|") }.toSet() + key
        sp.edit { putStringSet("limitsReported", kept) }
        return true
    }

    fun blocklistEtag(category: String): String? = sp.getString("etag.$category", null)

    fun setBlocklistEtag(category: String, etag: String?) = sp.edit { putString("etag.$category", etag) }

    /** Forget the pairing (the parent unpaired this phone). */
    fun clearPairing() = sp.edit {
        remove("deviceToken"); remove("deviceId"); remove("childName"); remove("configJson")
        remove("manualLock"); remove("overrideUntil")
    }
}
