package com.parentalcontrol.child.core.rules

/** The effective rules sent by the server (GET /device/config → rules). */
data class Rules(
    val version: Int = 0,
    val dailyLimitMinutes: Int? = null,
    val bonusMinutesToday: Int = 0,
    val schedules: List<Schedule> = emptyList(),
    val appRules: List<AppRule> = emptyList(),
    val categoryLimits: List<CategoryLimit> = emptyList(),
    val alwaysAllowedApps: Set<String> = emptySet(),
    val web: WebRules = WebRules(),
)

data class Schedule(
    val id: String,
    val name: String,
    /** 0 = Sunday … 6 = Saturday */
    val days: Set<Int>,
    /** Minutes after midnight; may be larger than [endMinute] when the window crosses midnight. */
    val startMinute: Int,
    val endMinute: Int,
    val allowedApps: Set<String> = emptySet(),
)

data class AppRule(
    val appId: String,
    val mode: Mode,
    val dailyLimitMinutes: Int? = null,
) {
    enum class Mode { BLOCK, ALLOW, LIMIT }
}

data class CategoryLimit(val category: String, val dailyLimitMinutes: Int)

data class WebRules(
    val blockedCategories: Set<String> = setOf("adult", "gambling"),
    val safeSearch: Boolean = true,
    val customBlockedDomains: Set<String> = emptySet(),
    val customAllowedDomains: Set<String> = emptySet(),
    /** Categories whose blocked attempts are reported to the server right away. */
    val reportCategories: Set<String> = emptySet(),
    /** Whether normal visits are reported for browsing history. */
    val reportVisits: Boolean = false,
)
