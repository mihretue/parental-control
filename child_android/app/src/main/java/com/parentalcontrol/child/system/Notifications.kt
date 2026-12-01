package com.parentalcontrol.child.system

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import com.parentalcontrol.child.R
import com.parentalcontrol.child.ui.HomeActivity

object Notifications {
    private const val CHANNEL_STATUS = "status"
    private const val CHANNEL_BLOCKED = "blocked"
    const val STATUS_ID = 1
    private const val BLOCKED_ID = 2

    fun createChannels(context: Context) {
        val nm = context.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL_STATUS, context.getString(R.string.channel_status), NotificationManager.IMPORTANCE_LOW),
        )
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL_BLOCKED, context.getString(R.string.channel_blocked), NotificationManager.IMPORTANCE_DEFAULT),
        )
    }

    /**
     * The always-visible notice that this phone is protected by a parent. Google Play requires
     * monitoring apps to show one; it also keeps the guard service running.
     */
    fun status(context: Context): Notification =
        NotificationCompat.Builder(context, CHANNEL_STATUS)
            .setSmallIcon(R.drawable.ic_shield)
            .setContentTitle(context.getString(R.string.status_title))
            .setContentText(context.getString(R.string.status_text))
            .setOngoing(true)
            .setContentIntent(openHome(context))
            .build()

    fun siteBlocked(context: Context, host: String, category: String) {
        val text = context.getString(R.string.site_blocked_text, host)
        val n = NotificationCompat.Builder(context, CHANNEL_BLOCKED)
            .setSmallIcon(R.drawable.ic_shield)
            .setContentTitle(context.getString(R.string.site_blocked_title))
            .setContentText(text)
            .setSubText(category)
            .setAutoCancel(true)
            .setContentIntent(openHome(context))
            .build()
        runCatching { context.getSystemService(NotificationManager::class.java).notify(BLOCKED_ID, n) }
    }

    private fun openHome(context: Context): PendingIntent = PendingIntent.getActivity(
        context,
        0,
        Intent(context, HomeActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        PendingIntent.FLAG_IMMUTABLE,
    )
}
