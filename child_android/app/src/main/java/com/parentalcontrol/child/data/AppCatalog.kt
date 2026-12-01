package com.parentalcontrol.child.data

import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import org.json.JSONArray
import org.json.JSONObject

/** Names and categories of installed apps, in the categories the backend uses. */
class AppCatalog(private val context: Context) {
    private val pm: PackageManager = context.packageManager
    private val cache = HashMap<String, String>()

    fun label(pkg: String): String = try {
        pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()
    } catch (e: PackageManager.NameNotFoundException) {
        pkg
    }

    fun category(pkg: String): String = cache.getOrPut(pkg) {
        if (pkg in MESSAGING) return@getOrPut "messaging"
        val info = try {
            pm.getApplicationInfo(pkg, 0)
        } catch (e: PackageManager.NameNotFoundException) {
            return@getOrPut "other"
        }
        when (info.category) {
            ApplicationInfo.CATEGORY_GAME -> "games"
            ApplicationInfo.CATEGORY_SOCIAL -> "social"
            ApplicationInfo.CATEGORY_VIDEO, ApplicationInfo.CATEGORY_AUDIO -> "video"
            ApplicationInfo.CATEGORY_PRODUCTIVITY -> "education"
            else -> "other"
        }
    }

    /** Apps the child can open from the home screen, for the parent's app list. */
    fun launchable(): JSONArray {
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val apps = pm.queryIntentActivities(intent, 0)
            .map { it.activityInfo.packageName }
            .distinct()
            .filter { it != context.packageName }
        return JSONArray(apps.map { JSONObject().put("appId", it).put("label", label(it)).put("category", category(it)) })
    }

    companion object {
        /** Messaging apps often declare no category; Telegram matters most here. */
        private val MESSAGING = setOf(
            "org.telegram.messenger", "org.telegram.messenger.web", "org.thunderdog.challegram",
            "com.whatsapp", "com.facebook.orca", "com.viber.voip", "com.imo.android.imoim",
        )
    }
}
