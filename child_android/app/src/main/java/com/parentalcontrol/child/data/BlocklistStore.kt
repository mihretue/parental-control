package com.parentalcontrol.child.data

import com.parentalcontrol.child.core.web.CategoryList
import java.io.File

/** Downloaded category lists, kept as files and loaded into memory as hash lists. */
class BlocklistStore(private val dir: File, private val prefs: Prefs) {
    private val lists = HashMap<String, CategoryList>()

    init {
        dir.mkdirs()
    }

    @Synchronized
    fun all(): Map<String, CategoryList> = HashMap(lists)

    /** Load saved lists for [categories] (on start, before the first sync). */
    @Synchronized
    fun load(categories: Collection<String>) {
        for (c in categories) {
            val f = file(c)
            if (c !in lists && f.exists()) lists[c] = f.bufferedReader().useLines(CategoryList::fromLines)
        }
    }

    /** Download lists that changed. Returns true when anything was updated. */
    fun refresh(api: DeviceApi, categories: Collection<String>): Boolean {
        var changed = false
        for (c in categories) {
            val etag = if (file(c).exists()) prefs.blocklistEtag(c) else null
            val res = api.blocklist(c, etag) ?: continue
            // Write to a temp file first so a failed download never leaves a half list.
            val tmp = File(dir, "$c.tmp")
            tmp.writeText(res.body)
            if (!tmp.renameTo(file(c))) continue
            val list = file(c).bufferedReader().useLines(CategoryList::fromLines)
            synchronized(this) { lists[c] = list }
            prefs.setBlocklistEtag(c, res.etag)
            changed = true
        }
        return changed
    }

    private fun file(category: String) = File(dir, "$category.txt")
}
