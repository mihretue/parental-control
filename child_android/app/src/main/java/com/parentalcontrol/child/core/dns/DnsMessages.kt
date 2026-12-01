package com.parentalcontrol.child.core.dns

import java.io.ByteArrayOutputStream

/** Builds the DNS messages the filter sends: blocked answers and rewritten SafeSearch queries/answers. */
object DnsMessages {
    private const val RCODE_NXDOMAIN = 3

    /** "No such domain" for a blocked name: the browser shows that the site can't be reached. */
    fun blocked(query: DnsQuery): ByteArray {
        val out = query.dnsPayload.copyOfRange(0, query.questionEnd)
        val rd = u16(out, 2) and 0x0100
        putU16(out, 2, 0x8000 or rd or 0x0080 or RCODE_NXDOMAIN) // QR, RD copied, RA, NXDOMAIN
        putU16(out, 6, 0) // answers
        putU16(out, 8, 0) // authority
        putU16(out, 10, 0) // additional
        return out
    }

    /** The same query asking for [newName] instead (e.g. forcesafesearch.google.com). */
    fun withName(query: DnsQuery, newName: String): ByteArray {
        val out = ByteArrayOutputStream()
        out.write(query.dnsPayload, 0, 12)
        DnsName.write(newName, out)
        out.write(query.dnsPayload, query.questionEnd - 4, 4) // type + class
        val msg = out.toByteArray()
        putU16(msg, 6, 0)
        putU16(msg, 8, 0)
        putU16(msg, 10, 0) // drop EDNS and other extra records
        return msg
    }

    /**
     * Turns the upstream answer for the substitute name into an answer for the original
     * question: A and AAAA records are kept and renamed to the original name; CNAMEs are dropped.
     */
    fun renameAnswer(query: DnsQuery, upstream: ByteArray): ByteArray? {
        if (upstream.size < 12) return null
        val (_, qEnd) = DnsName.read(upstream, 12) ?: return null
        var pos = qEnd + 4
        val records = ByteArrayOutputStream()
        var count = 0
        repeat(u16(upstream, 6)) {
            val (_, afterName) = DnsName.read(upstream, pos) ?: return null
            if (afterName + 10 > upstream.size) return null
            val type = u16(upstream, afterName)
            val rdLen = u16(upstream, afterName + 8)
            val rrEnd = afterName + 10 + rdLen
            if (rrEnd > upstream.size) return null
            if (type == DnsQuery.TYPE_A || type == DnsQuery.TYPE_AAAA) {
                records.write(0xC0)
                records.write(0x0C) // pointer to the question name at offset 12
                records.write(upstream, afterName, 10 + rdLen)
                count++
            }
            pos = rrEnd
        }
        val out = ByteArrayOutputStream()
        out.write(query.dnsPayload, 0, query.questionEnd)
        out.write(records.toByteArray())
        val msg = out.toByteArray()
        putU16(msg, 2, u16(upstream, 2))
        putU16(msg, 4, 1)
        putU16(msg, 6, count)
        putU16(msg, 8, 0)
        putU16(msg, 10, 0)
        return msg
    }
}
