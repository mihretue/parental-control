package com.parentalcontrol.child.enforce

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import com.parentalcontrol.child.core.rules.UsageToday
import com.parentalcontrol.child.data.AppCatalog
import java.time.LocalDate
import java.time.ZoneId
import org.json.JSONArray
import org.json.JSONObject

class UsageSummary(val date: String, val usage: UsageToday, val apps: JSONArray)

/** Screen time from Android's usage stats (needs "Usage access"). */
class UsageReader(private val context: Context, private val catalog: AppCatalog) {
    private val usm = context.getSystemService(UsageStatsManager::class.java)

    /** Not counted as screen time: this app, the home screen and system UI. */
    private val ignored: Set<String> by lazy {
        val home = context.packageManager
            .queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0)
            .map { it.activityInfo.packageName }
        (home + listOf(context.packageName, "com.android.systemui", "android")).toSet()
    }

    fun today(zone: ZoneId, alwaysAllowed: Set<String> = emptySet()): UsageSummary {
        val date = LocalDate.now(zone)
        val start = date.atStartOfDay(zone).toInstant().toEpochMilli()
        val now = System.currentTimeMillis()
        val millis = foregroundMillis(start, now)

        val byApp = millis.mapValues { (it.value / 60_000).toInt() }.filterValues { it > 0 }
        val byCategory = HashMap<String, Int>()
        for ((pkg, min) in byApp) byCategory.merge(catalog.category(pkg), min, Int::plus)
        // Always-allowed apps (education, maps) don't use up the daily limit.
        val counted = byApp.filterKeys { it !in alwaysAllowed }.values.sum()

        val apps = JSONArray(byApp.map { (pkg, min) ->
            JSONObject().put("appId", pkg).put("label", catalog.label(pkg)).put("category", catalog.category(pkg)).put("minutes", min)
        })
        return UsageSummary(date.toString(), UsageToday(counted, byApp, byCategory), apps)
    }

    private var current: String? = null
    private var queriedUntil = 0L

    /**
     * The app in front right now, from "resumed" events. Called every 1.5 s, so after the first
     * call only the events since the last call are read.
     */
    fun foregroundApp(): String? {
        val now = System.currentTimeMillis()
        val from = if (queriedUntil == 0L) now - 60 * 60_000L else queriedUntil - 2_000
        val events = usm.queryEvents(from, now)
        val e = UsageEvents.Event()
        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            if (e.eventType == UsageEvents.Event.ACTIVITY_RESUMED) current = e.packageName
        }
        queriedUntil = now
        return current
    }

    private fun foregroundMillis(start: Long, end: Long): Map<String, Long> {
        val totals = HashMap<String, Long>()
        val resumedAt = HashMap<String, Long>()
        val events = usm.queryEvents(start, end)
        val e = UsageEvents.Event()
        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            val pkg = e.packageName ?: continue
            if (pkg in ignored) continue
            when (e.eventType) {
                UsageEvents.Event.ACTIVITY_RESUMED -> resumedAt.putIfAbsent(pkg, e.timeStamp)
                UsageEvents.Event.ACTIVITY_PAUSED, UsageEvents.Event.ACTIVITY_STOPPED -> {
                    val from = resumedAt.remove(pkg) ?: continue
                    totals.merge(pkg, e.timeStamp - from, Long::plus)
                }
            }
        }
        for ((pkg, from) in resumedAt) totals.merge(pkg, end - from, Long::plus)
        return totals
    }
}
