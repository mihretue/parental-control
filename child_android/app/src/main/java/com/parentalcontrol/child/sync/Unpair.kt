package com.parentalcontrol.child.sync

import android.content.Context
import android.content.Intent
import com.parentalcontrol.child.App
import com.parentalcontrol.child.enforce.GuardService
import com.parentalcontrol.child.vpn.FilterVpnService

/** The parent removed this phone: stop protection and go back to the pairing screen. */
object Unpair {
    fun run(context: Context) {
        App.graph.prefs.clearPairing()
        SyncScheduler.cancelAll(context)
        GuardService.stop(context)
        context.stopService(Intent(context, FilterVpnService::class.java))
    }
}
