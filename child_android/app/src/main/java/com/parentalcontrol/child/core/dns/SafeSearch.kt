package com.parentalcontrol.child.core.dns

/**
 * Search engines and YouTube offer special hosts that always apply SafeSearch / Restricted Mode.
 * When SafeSearch is on, lookups for the normal hosts are answered with these hosts' addresses.
 */
object SafeSearch {
    private const val GOOGLE = "forcesafesearch.google.com"
    private const val YOUTUBE = "restrict.youtube.com"
    private const val BING = "strict.bing.com"
    private const val DUCKDUCKGO = "safe.duckduckgo.com"

    private val youtubeHosts = setOf(
        "youtube.com", "www.youtube.com", "m.youtube.com",
        "youtubei.googleapis.com", "youtube.googleapis.com", "www.youtube-nocookie.com",
    )

    /** The substitute host for [name], or null when it isn't a search or YouTube host. */
    fun substitute(name: String): String? = when {
        name in youtubeHosts -> YOUTUBE
        isGoogleSearch(name) -> GOOGLE
        name == "bing.com" || name == "www.bing.com" -> BING
        name == "duckduckgo.com" || name == "www.duckduckgo.com" -> DUCKDUCKGO
        else -> null
    }

    /** google.com, www.google.com and country sites like www.google.com.et or google.co.uk. */
    private fun isGoogleSearch(name: String): Boolean {
        val host = name.removePrefix("www.")
        if (!host.startsWith("google.")) return false
        val tld = host.removePrefix("google.")
        return tld.matches(Regex("[a-z]{2,3}(\\.[a-z]{2})?"))
    }
}
