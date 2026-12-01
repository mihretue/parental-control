package com.parentalcontrol.child.enforce

import android.content.Context
import android.telecom.TelecomManager
import com.parentalcontrol.child.App
import com.parentalcontrol.child.core.rules.BlockReason
import com.parentalcontrol.child.core.rules.Decision
import com.parentalcontrol.child.core.rules.Policy
import com.parentalcontrol.child.ui.BlockActivity
import org.json.JSONObject

/** One enforcement step: who is in front, may they be, and if not, show the block screen. */
class Enforcer(private val context: Context, private val g: App.Graph) {
    private val reader = UsageReader(context, g.catalog)
    private var summary: UsageSummary? = null
    private var summaryAt = 0L

    /** Never blocked: this app, the phone app (calls and emergency), system UI. */
    private val exempt: Set<String> by lazy {
        val dialer = context.getSystemService(TelecomManager::class.java)?.defaultDialerPackage
        setOfNotNull(context.packageName, dialer, "com.android.systemui", "com.android.emergency", "com.android.phone")
    }

    fun step() {
        val app = reader.foregroundApp() ?: return
        val decision = decide(app)
        if (decision.blocked) {
            reportLimit(app, decision)
            BlockActivity.show(context, decision, app)
        }
    }

    fun decide(app: String): Decision {
        val rules = g.rules.rules
        val usage = usage(rules.alwaysAllowedApps)
        return Policy.decide(
            app = app,
            appCategory = g.catalog.category(app),
            rules = rules,
            usage = usage.usage,
            lock = g.prefs.lockState,
            now = g.rules.moment(),
            nowMillis = System.currentTimeMillis(),
            exempt = exempt,
        )
    }

    /** Usage is re-read every 30 s; minutes don't change faster than that matters. */
    private fun usage(alwaysAllowed: Set<String>): UsageSummary {
        val now = System.currentTimeMillis()
        val cached = summary
        if (cached != null && now - summaryAt < 30_000) return cached
        return reader.today(g.rules.zone, alwaysAllowed).also { summary = it; summaryAt = now }
    }

    fun invalidate() {
        summary = null
    }

    /** Tell the parent once per day per limit that it was reached. */
    private fun reportLimit(app: String, d: Decision) {
        val scope = when (d.reason) {
            BlockReason.DAILY_LIMIT -> "daily"
            BlockReason.APP_LIMIT -> app
            BlockReason.CATEGORY_LIMIT -> "category:${d.detail}"
            else -> return
        }
        val date = g.rules.now().toLocalDate().toString()
        if (!g.prefs.markLimitReported("$date|$scope")) return
        val isApp = d.reason == BlockReason.APP_LIMIT
        g.events.add(
            "limit_reached",
            appId = if (isApp) app else null,
            meta = JSONObject().put("label", if (isApp) g.catalog.label(app) else scope),
        )
    }
}
