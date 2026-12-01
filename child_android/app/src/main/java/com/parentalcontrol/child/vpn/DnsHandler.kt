package com.parentalcontrol.child.vpn

import com.parentalcontrol.child.core.dns.DnsMessages
import com.parentalcontrol.child.core.dns.DnsQuery
import com.parentalcontrol.child.core.dns.SafeSearch
import com.parentalcontrol.child.core.dns.UdpPacket
import com.parentalcontrol.child.core.web.VisitFilter
import com.parentalcontrol.child.core.web.WebVerdict
import com.parentalcontrol.child.data.EventQueue
import com.parentalcontrol.child.data.RuleStore

/**
 * Answers one DNS query: blocked names get "no such domain", SafeSearch hosts are rewritten,
 * everything else is forwarded. Blocked attempts and visits are queued as events.
 */
class DnsHandler(
    private val rules: RuleStore,
    private val events: EventQueue,
    private val upstream: UpstreamResolver,
    private val onBlocked: (host: String, category: String) -> Unit,
) {
    private val visits = VisitFilter()

    /** Returns the IPv4 packet to write back, or null to drop the query. Called from several threads. */
    fun handle(query: DnsQuery): ByteArray? {
        val web = rules.rules.web
        when (val verdict = rules.webFilter.check(query.name)) {
            is WebVerdict.Blocked -> {
                if (query.type == DnsQuery.TYPE_A || query.type == DnsQuery.TYPE_AAAA) report(query.name, verdict.category)
                return UdpPacket.reply(query, DnsMessages.blocked(query))
            }
            WebVerdict.Allowed -> Unit
        }

        val substitute = if (web.safeSearch) SafeSearch.substitute(query.name) else null
        val answer = if (substitute != null) {
            upstream.resolve(DnsMessages.withName(query, substitute))?.let { DnsMessages.renameAnswer(query, it) }
        } else {
            upstream.resolve(query.dnsPayload)
        } ?: return null

        if (web.reportVisits && query.type == DnsQuery.TYPE_A) {
            val site = synchronized(visits) { visits.siteToReport(query.name, System.currentTimeMillis()) }
            site?.let { events.add("site_visit", domain = it) }
        }
        return UdpPacket.reply(query, answer)
    }

    private var lastReport = ""
    private var lastReportAt = 0L

    @Synchronized
    private fun report(host: String, category: String) {
        // Browsers retry the same name several times a second; count one attempt per few seconds.
        val now = System.currentTimeMillis()
        if (host == lastReport && now - lastReportAt < 5_000) return
        lastReport = host
        lastReportAt = now
        events.add("site_blocked", domain = host, category = category)
        onBlocked(host, category)
    }
}
