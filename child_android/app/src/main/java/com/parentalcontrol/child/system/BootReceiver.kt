package com.parentalcontrol.child.system

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.parentalcontrol.child.App
import com.parentalcontrol.child.enforce.GuardService
import com.parentalcontrol.child.sync.SyncScheduler
import com.parentalcontrol.child.vpn.FilterVpnService

/** Restarts protection after a reboot or an app update. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (!App.graph.prefs.isPaired) return
        FilterVpnService.startIfAllowed(context)
        GuardService.start(context)
        SyncScheduler.schedule(context)
    }
}
