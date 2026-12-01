package com.parentalcontrol.child.enforce

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.parentalcontrol.child.App
import com.parentalcontrol.child.sync.SyncScheduler
import com.parentalcontrol.child.system.Notifications
import com.parentalcontrol.child.vpn.FilterVpnService
import java.util.concurrent.Executors

/**
 * Always-on service: checks the app in front every 1.5 s, restarts the web filter if it stopped,
 * and syncs every 5 minutes (heartbeat, events) on top of WorkManager's 15-minute sync.
 */
class GuardService : Service() {
    private val worker = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private lateinit var enforcer: Enforcer
    private var lastSync = 0L

    private val tick = object : Runnable {
        override fun run() {
            worker.execute { runCatching { enforcer.step() } }
            maintenance()
            main.postDelayed(this, TICK_MS)
        }
    }

    override fun onCreate() {
        super.onCreate()
        enforcer = Enforcer(this, App.graph)
        ServiceCompat.startForeground(
            this,
            Notifications.STATUS_ID,
            Notifications.status(this),
            ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE,
        )
        main.post(tick)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_CHECK) {
            enforcer.invalidate()
            worker.execute { runCatching { enforcer.step() } }
        }
        return START_STICKY
    }

    private fun maintenance() {
        val now = System.currentTimeMillis()
        if (now - lastSync > SYNC_MS) {
            lastSync = now
            if (!FilterVpnService.isRunning) FilterVpnService.startIfAllowed(this)
            SyncScheduler.syncNow(this)
        }
    }

    override fun onDestroy() {
        main.removeCallbacks(tick)
        worker.shutdownNow()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        private const val TICK_MS = 1_500L
        private const val SYNC_MS = 5 * 60_000L
        private const val ACTION_CHECK = "check"

        fun start(context: Context) {
            ContextCompat.startForegroundService(context, Intent(context, GuardService::class.java))
        }

        /** Re-check right away (after a command or new rules). */
        fun checkNow(context: Context) {
            ContextCompat.startForegroundService(context, Intent(context, GuardService::class.java).setAction(ACTION_CHECK))
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, GuardService::class.java))
        }
    }
}
