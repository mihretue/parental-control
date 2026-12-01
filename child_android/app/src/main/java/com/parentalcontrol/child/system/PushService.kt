package com.parentalcontrol.child.system

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import com.parentalcontrol.child.App
import com.parentalcontrol.child.sync.SyncScheduler

/**
 * The server sends a silent push when there's something new (lock, rules, +time).
 * The app then syncs right away instead of waiting for the next periodic sync.
 */
class PushService : FirebaseMessagingService() {
    override fun onMessageReceived(message: RemoteMessage) {
        if (App.graph.prefs.isPaired) SyncScheduler.syncNow(this)
    }

    override fun onNewToken(token: String) {
        App.graph.prefs.pushToken = token
        if (App.graph.prefs.isPaired) SyncScheduler.syncNow(this)
    }
}
