package com.parentalcontrol.child.ui

import android.app.Activity
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import com.parentalcontrol.child.App
import com.parentalcontrol.child.R

/** Dialogs the child uses to ask the parent for more time or to unblock an app. */
object RequestPrompt {
    private val MINUTES = intArrayOf(15, 30, 60)

    fun moreTime(activity: Activity) {
        val labels = MINUTES.map { activity.getString(R.string.minutes, it) }.toTypedArray()
        AlertDialog.Builder(activity)
            .setTitle(R.string.ask_more_time)
            .setItems(labels) { _, i -> send(activity) { App.graph.api.request("more_time", minutes = MINUTES[i]) } }
            .show()
    }

    fun unblockApp(activity: Activity, appId: String) {
        val label = App.graph.catalog.label(appId)
        AlertDialog.Builder(activity)
            .setTitle(R.string.ask_unblock)
            .setMessage(activity.getString(R.string.ask_unblock_app, label))
            .setPositiveButton(R.string.send) { _, _ -> send(activity) { App.graph.api.request("unblock_app", target = appId) } }
            .setNegativeButton(R.string.cancel, null)
            .show()
    }

    private fun send(activity: Activity, call: () -> Unit) {
        activity.background(call) { result ->
            val msg = if (result.isSuccess) R.string.request_sent else R.string.error_network
            Toast.makeText(activity, msg, Toast.LENGTH_LONG).show()
        }
    }
}
