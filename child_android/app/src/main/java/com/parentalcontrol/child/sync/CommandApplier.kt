package com.parentalcontrol.child.sync

import android.content.Context
import com.parentalcontrol.child.App
import com.parentalcontrol.child.data.Command
import com.parentalcontrol.child.enforce.GuardService

/**
 * Applies the parent's commands. Rules and +time already arrive in the config itself,
 * so those commands only need acknowledging. Returns the ids to acknowledge.
 */
class CommandApplier(private val context: Context, private val g: App.Graph) {
    fun apply(commands: List<Command>): List<String> {
        for (c in commands) {
            when (c.type) {
                "lock" -> g.prefs.lockState = g.prefs.lockState.copy(manualLock = true, overrideUntil = 0)
                "unlock" -> {
                    // Unlock also pauses schedules and the daily limit for a while (default 1 hour).
                    val minutes = c.payload.optInt("minutes", DEFAULT_UNLOCK_MINUTES)
                    g.prefs.lockState = g.prefs.lockState.copy(
                        manualLock = false,
                        overrideUntil = System.currentTimeMillis() + minutes * 60_000L,
                    )
                }
                "add_time", "sync_rules", "sync_blocklists" -> Unit
            }
        }
        if (commands.isNotEmpty()) GuardService.checkNow(context)
        return commands.map { it.id }
    }

    companion object {
        const val DEFAULT_UNLOCK_MINUTES = 60
    }
}
