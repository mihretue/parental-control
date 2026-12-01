package com.parentalcontrol.child.data

import com.parentalcontrol.child.core.rules.LocalMoment
import com.parentalcontrol.child.core.rules.Rules
import com.parentalcontrol.child.core.web.WebFilter
import java.time.ZoneId
import java.time.ZonedDateTime
import org.json.JSONObject

/** The rules currently enforced, rebuilt whenever a new config arrives. */
class RuleStore(private val prefs: Prefs, private val blocklists: BlocklistStore) {
    @Volatile var config: DeviceConfig? = prefs.configJson?.let { runCatching { ConfigParser.parse(JSONObject(it)) }.getOrNull() }
        private set

    @Volatile var webFilter: WebFilter = buildFilter()
        private set

    val rules: Rules get() = config?.rules ?: Rules()

    val zone: ZoneId get() = runCatching { ZoneId.of(config?.timezone ?: DEFAULT_ZONE) }.getOrDefault(ZoneId.of(DEFAULT_ZONE))

    init {
        blocklists.load(rules.web.blockedCategories)
        webFilter = buildFilter()
    }

    fun update(json: JSONObject): DeviceConfig {
        val parsed = ConfigParser.parse(json)
        prefs.configJson = json.toString()
        prefs.childName = parsed.childName
        config = parsed
        rebuildFilter()
        return parsed
    }

    fun rebuildFilter() {
        blocklists.load(rules.web.blockedCategories)
        webFilter = buildFilter()
    }

    /** Now, in the family's timezone. */
    fun now(): ZonedDateTime = ZonedDateTime.now(zone)

    fun moment(): LocalMoment {
        val t = now()
        return LocalMoment(t.dayOfWeek.value % 7, t.hour * 60 + t.minute) // java: Mon=1 … Sun=7 → Sun=0
    }

    private fun buildFilter(): WebFilter {
        val web = rules.web
        return WebFilter(blocklists.all(), web.blockedCategories, web.customBlockedDomains, web.customAllowedDomains)
    }

    companion object {
        const val DEFAULT_ZONE = "Africa/Addis_Ababa"
    }
}
