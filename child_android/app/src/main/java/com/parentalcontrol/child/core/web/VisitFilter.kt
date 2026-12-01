package com.parentalcontrol.child.core.web

/**
 * A page load triggers many lookups (CDNs, ads, analytics). For browsing history we keep only
 * the site itself (e.g. "news.example.com" → "example.com"), skip infrastructure domains,
 * and report each site at most once per [windowMillis].
 */
class VisitFilter(private val windowMillis: Long = 30 * 60_000L) {
    private val lastReported = HashMap<String, Long>()

    /** The site to record for [host] at [now], or null if it should not be recorded. */
    fun siteToReport(host: String, now: Long): String? {
        val site = siteOf(host) ?: return null
        if (NOISE.any { site == it || site.endsWith(".$it") }) return null
        val last = lastReported[site]
        if (last != null && now - last < windowMillis) return null
        lastReported[site] = now
        if (lastReported.size > 2_000) lastReported.entries.removeIf { now - it.value >= windowMillis }
        return site
    }

    companion object {
        /** Second-level suffixes where the site is three labels long (example.com.et). */
        private val SECOND_LEVEL = setOf(
            "com.et", "gov.et", "edu.et", "org.et", "net.et", "co.uk", "org.uk", "ac.uk",
            "com.au", "co.ke", "co.za", "com.ng", "co.in", "com.br", "co.jp",
        )

        private val NOISE = setOf(
            "googleapis.com", "gstatic.com", "googleusercontent.com", "googlevideo.com", "google-analytics.com",
            "googletagmanager.com", "googlesyndication.com", "doubleclick.net", "gvt1.com", "gvt2.com", "1e100.net",
            "app-measurement.com", "crashlytics.com", "firebaseio.com", "firebaselogging.com",
            "fbcdn.net", "facebook.net", "cdninstagram.com", "whatsapp.net", "akamaihd.net", "akamaized.net",
            "cloudfront.net", "cloudflare.com", "fastly.net", "amazonaws.com", "azureedge.net", "msftncsi.com",
            "xiaomi.net", "samsungcloudsolution.com", "tiktokcdn.com", "ytimg.com", "ggpht.com",
        )

        fun siteOf(host: String): String? {
            val labels = host.lowercase().trimEnd('.').split('.').filter { it.isNotEmpty() }
            if (labels.size < 2) return null
            val lastTwo = labels.takeLast(2).joinToString(".")
            val take = if (lastTwo in SECOND_LEVEL && labels.size >= 3) 3 else 2
            return labels.takeLast(take).joinToString(".")
        }
    }
}
