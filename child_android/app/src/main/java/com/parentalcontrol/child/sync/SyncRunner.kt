package com.parentalcontrol.child.sync

import android.content.Context
import android.os.BatteryManager
import com.parentalcontrol.child.App
import com.parentalcontrol.child.BuildConfig
import com.parentalcontrol.child.enforce.UsageReader
import com.parentalcontrol.child.vpn.FilterVpnService
import org.json.JSONObject

/** One full sync with the server. Throws on network errors so WorkManager retries. */
class SyncRunner(private val context: Context, private val g: App.Graph) {
    fun run() {
        // 1. Rules and pending commands.
        val config = g.rules.update(g.api.config())
        val acked = CommandApplier(context, g).apply(config.commands)
        g.api.ackCommands(acked)

        // 2. Blocklists that changed.
        if (g.blocklists.refresh(g.api, config.rules.web.blockedCategories)) g.rules.rebuildFilter()

        // 3. Queued events (blocked sites, visits, tamper, limits).
        g.events.flush { g.api.sendEvents(it) }

        // 4. Today's app usage and the installed apps list.
        val usage = UsageReader(context, g.catalog).today(g.rules.zone)
        if (usage.apps.length() > 0) g.api.sendUsage(usage.date, usage.apps)
        val apps = g.catalog.launchable()
        val appsHash = apps.toString().hashCode()
        if (appsHash != g.prefs.appsHash) {
            g.api.sendApps(apps)
            g.prefs.appsHash = appsHash
        }

        // 5. Status for the parent's dashboard.
        g.api.heartbeat(heartbeat())
    }

    private fun heartbeat(): JSONObject {
        val battery = context.getSystemService(BatteryManager::class.java)
            .getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
        val body = JSONObject()
            .put("isLocked", g.prefs.lockState.manualLock)
            .put("filterActive", FilterVpnService.isRunning)
            .put("appVersion", BuildConfig.VERSION_NAME)
            .put("rulesVersion", g.rules.rules.version)
        if (battery in 0..100) body.put("batteryLevel", battery)
        g.prefs.pushToken?.let { body.put("pushToken", it) }
        return body
    }
}
