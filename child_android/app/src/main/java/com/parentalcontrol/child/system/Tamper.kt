package com.parentalcontrol.child.system

import android.content.Context
import com.parentalcontrol.child.App
import com.parentalcontrol.child.sync.SyncScheduler
import org.json.JSONObject

/** Reports attempts to weaken protection; the parent gets a tamper alert (Premium). */
object Tamper {
    const val VPN_OFF = "vpn_off"
    const val APP_DISABLED = "app_disabled"
    const val UNINSTALL_ATTEMPT = "uninstall_attempt"
    const val PERMISSION_REVOKED = "permission_revoked"

    fun report(context: Context, kind: String, detail: String? = null) {
        if (!App.graph.prefs.isPaired) return
        val meta = JSONObject().put("kind", kind)
        detail?.let { meta.put("detail", it) }
        App.graph.events.add("tamper", meta = meta)
        SyncScheduler.syncNow(context)
    }
}
