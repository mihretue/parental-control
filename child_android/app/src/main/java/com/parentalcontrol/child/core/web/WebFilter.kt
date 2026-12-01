package com.parentalcontrol.child.core.web

/** Result of checking a host name. */
sealed interface WebVerdict {
    data object Allowed : WebVerdict
    /** [category] is a blocklist category (adult, gambling, …) or "custom" for the parent's own list. */
    data class Blocked(val category: String) : WebVerdict
}

/**
 * Decides whether a host is blocked. A rule on a domain covers its subdomains.
 * The parent's allow list wins over everything; then the parent's block list; then the categories.
 */
class WebFilter(
    private val categories: Map<String, CategoryList>,
    private val blockedCategories: Set<String>,
    customBlocked: Collection<String>,
    customAllowed: Collection<String>,
) {
    private val blocked = customBlocked.map { it.lowercase() }.toHashSet()
    private val allowed = customAllowed.map { it.lowercase() }.toHashSet()

    fun check(host: String): WebVerdict {
        val candidates = withParents(host.lowercase().trimEnd('.').removePrefix("www."))
        if (candidates.any { it in allowed }) return WebVerdict.Allowed
        if (candidates.any { it in blocked }) return WebVerdict.Blocked(CUSTOM)
        for (category in blockedCategories) {
            val list = categories[category] ?: continue
            if (candidates.any { list.contains(it) }) return WebVerdict.Blocked(category)
        }
        return WebVerdict.Allowed
    }

    companion object {
        const val CUSTOM = "custom"

        /** "a.b.example.com" → [a.b.example.com, b.example.com, example.com]. */
        fun withParents(host: String): List<String> {
            val labels = host.split('.')
            if (labels.size < 2) return listOf(host)
            return (0 until labels.size - 1).map { labels.subList(it, labels.size).joinToString(".") }
        }
    }
}
