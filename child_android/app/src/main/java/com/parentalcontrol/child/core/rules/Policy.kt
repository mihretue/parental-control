package com.parentalcontrol.child.core.rules

/** Why an app can't be used right now. */
enum class BlockReason { LOCKED, SCHEDULE, DAILY_LIMIT, APP_BLOCKED, APP_LIMIT, CATEGORY_LIMIT }

data class Decision(val reason: BlockReason?, val detail: String? = null) {
    val blocked: Boolean get() = reason != null

    companion object {
        val ALLOW = Decision(null)
    }
}

/** Today's foreground minutes, from the phone's usage stats. */
data class UsageToday(
    val totalMinutes: Int,
    val byApp: Map<String, Int>,
    val byCategory: Map<String, Int>,
)

/** Lock state set by the parent's commands. */
data class LockState(
    val manualLock: Boolean = false,
    /** Until this time (epoch ms) schedules and the daily limit are paused ("Unlock"). */
    val overrideUntil: Long = 0,
)

/**
 * Decides whether [app] may be in the foreground. Device-wide states (lock, schedule, daily
 * limit) come first; then rules for the specific app and its category.
 * [exempt] apps (this app, the dialer, system UI) are never blocked.
 */
object Policy {
    fun decide(
        app: String,
        appCategory: String,
        rules: Rules,
        usage: UsageToday,
        lock: LockState,
        now: LocalMoment,
        nowMillis: Long,
        exempt: Set<String>,
    ): Decision {
        if (app in exempt) return Decision.ALLOW
        val overridden = nowMillis < lock.overrideUntil
        if (lock.manualLock) return Decision(BlockReason.LOCKED)

        val alwaysAllowed = app in rules.alwaysAllowedApps
        if (!overridden) {
            val schedule = ScheduleClock.active(rules.schedules, now)
            if (schedule != null && !alwaysAllowed && app !in schedule.allowedApps) {
                return Decision(BlockReason.SCHEDULE, schedule.name)
            }
            val limit = rules.dailyLimitMinutes
            if (limit != null && !alwaysAllowed && usage.totalMinutes >= limit + rules.bonusMinutesToday) {
                return Decision(BlockReason.DAILY_LIMIT)
            }
        }
        if (alwaysAllowed) return Decision.ALLOW

        val rule = rules.appRules.firstOrNull { it.appId == app }
        when (rule?.mode) {
            AppRule.Mode.ALLOW -> return Decision.ALLOW
            AppRule.Mode.BLOCK -> return Decision(BlockReason.APP_BLOCKED)
            AppRule.Mode.LIMIT -> {
                val max = rule.dailyLimitMinutes ?: 0
                if ((usage.byApp[app] ?: 0) >= max) return Decision(BlockReason.APP_LIMIT)
            }
            null -> Unit
        }
        val catLimit = rules.categoryLimits.firstOrNull { it.category == appCategory }
        if (catLimit != null && (usage.byCategory[appCategory] ?: 0) >= catLimit.dailyLimitMinutes) {
            return Decision(BlockReason.CATEGORY_LIMIT, appCategory)
        }
        return Decision.ALLOW
    }
}
