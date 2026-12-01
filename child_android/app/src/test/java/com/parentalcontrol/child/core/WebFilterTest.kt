package com.parentalcontrol.child.core

import com.parentalcontrol.child.core.web.CategoryList
import com.parentalcontrol.child.core.web.VisitFilter
import com.parentalcontrol.child.core.web.WebFilter
import com.parentalcontrol.child.core.web.WebVerdict
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class WebFilterTest {
    private val lists = mapOf(
        "gambling" to CategoryList.fromLines(sequenceOf("betika.et", "casino.example")),
        "adult" to CategoryList.fromLines(sequenceOf("adult.example")),
    )

    private fun filter(blocked: Set<String> = emptySet(), allowed: Set<String> = emptySet()) =
        WebFilter(lists, setOf("adult", "gambling"), blocked, allowed)

    @Test fun blocksListedSitesAndTheirSubdomains() {
        assertEquals(WebVerdict.Blocked("gambling"), filter().check("www.betika.et"))
        assertEquals(WebVerdict.Blocked("gambling"), filter().check("m.live.betika.et"))
        assertEquals(WebVerdict.Blocked("adult"), filter().check("ADULT.example"))
        assertEquals(WebVerdict.Allowed, filter().check("wikipedia.org"))
    }

    @Test fun parentListsComeFirst() {
        assertEquals(WebVerdict.Blocked("custom"), filter(blocked = setOf("tiktok.com")).check("www.tiktok.com"))
        assertEquals(WebVerdict.Allowed, filter(allowed = setOf("casino.example")).check("casino.example"))
    }

    @Test fun categoriesNotBlockedAreIgnored() {
        val f = WebFilter(lists, setOf("adult"), emptySet(), emptySet())
        assertEquals(WebVerdict.Allowed, f.check("betika.et"))
    }

    @Test fun visitsAreReducedToSitesAndDeduplicated() {
        val v = VisitFilter(windowMillis = 1_000)
        assertEquals("example.com", v.siteToReport("news.example.com", 0))
        assertNull(v.siteToReport("www.example.com", 500))
        assertEquals("example.com", v.siteToReport("example.com", 1_500))
        assertEquals("addis.com.et", v.siteToReport("www.addis.com.et", 0))
        assertNull(v.siteToReport("r3---sn.googlevideo.com", 0))
    }
}
