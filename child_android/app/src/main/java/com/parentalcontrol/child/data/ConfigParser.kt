package com.parentalcontrol.child.data

import com.parentalcontrol.child.core.rules.AppRule
import com.parentalcontrol.child.core.rules.CategoryLimit
import com.parentalcontrol.child.core.rules.Rules
import com.parentalcontrol.child.core.rules.Schedule
import com.parentalcontrol.child.core.rules.WebRules
import org.json.JSONArray
import org.json.JSONObject

data class Command(val id: String, val type: String, val payload: JSONObject)

/** GET /device/config, parsed. */
data class DeviceConfig(
    val childName: String,
    val timezone: String,
    val rules: Rules,
    val blocklistVersions: Map<String, Int>,
    val commands: List<Command>,
)

object ConfigParser {
    fun parse(json: JSONObject): DeviceConfig {
        val versions = json.optJSONObject("blocklistVersions") ?: JSONObject()
        return DeviceConfig(
            childName = json.getJSONObject("child").getString("name"),
            timezone = json.optString("timezone", "Africa/Addis_Ababa"),
            rules = rules(json.getJSONObject("rules")),
            blocklistVersions = versions.keys().asSequence().associateWith { versions.getInt(it) },
            commands = json.optJSONArray("commands").objects().map {
                Command(it.getString("id"), it.getString("type"), it.optJSONObject("payload") ?: JSONObject())
            },
        )
    }

    private fun rules(r: JSONObject) = Rules(
        version = r.optInt("version"),
        dailyLimitMinutes = if (r.isNull("dailyLimitMinutes")) null else r.optInt("dailyLimitMinutes"),
        bonusMinutesToday = r.optInt("bonusMinutesToday"),
        schedules = r.optJSONArray("schedules").objects().map(::schedule),
        appRules = r.optJSONArray("appRules").objects().map {
            AppRule(
                appId = it.getString("appId"),
                mode = AppRule.Mode.valueOf(it.getString("mode").uppercase()),
                dailyLimitMinutes = if (it.has("dailyLimitMinutes")) it.getInt("dailyLimitMinutes") else null,
            )
        },
        categoryLimits = r.optJSONArray("categoryLimits").objects().map {
            CategoryLimit(it.getString("category"), it.getInt("dailyLimitMinutes"))
        },
        alwaysAllowedApps = r.optJSONArray("alwaysAllowedApps").strings().toSet(),
        web = web(r.optJSONObject("web") ?: JSONObject()),
    )

    private fun schedule(s: JSONObject) = Schedule(
        id = s.getString("id"),
        name = s.getString("name"),
        days = (0 until s.getJSONArray("days").length()).map { s.getJSONArray("days").getInt(it) }.toSet(),
        startMinute = minutes(s.getString("start")),
        endMinute = minutes(s.getString("end")),
        allowedApps = s.optJSONArray("allowedApps").strings().toSet(),
    )

    private fun web(w: JSONObject) = WebRules(
        blockedCategories = w.optJSONArray("blockedCategories").strings().toSet(),
        safeSearch = w.optBoolean("safeSearch", true),
        customBlockedDomains = w.optJSONArray("customBlockedDomains").strings().toSet(),
        customAllowedDomains = w.optJSONArray("customAllowedDomains").strings().toSet(),
        reportCategories = w.optJSONArray("reportCategories").strings().toSet(),
        reportVisits = w.optBoolean("reportVisits", false),
    )

    private fun minutes(hhmm: String): Int = hhmm.substringBefore(':').toInt() * 60 + hhmm.substringAfter(':').toInt()

    private fun JSONArray?.objects(): List<JSONObject> =
        if (this == null) emptyList() else (0 until length()).map { getJSONObject(it) }

    private fun JSONArray?.strings(): List<String> =
        if (this == null) emptyList() else (0 until length()).map { getString(it) }
}
