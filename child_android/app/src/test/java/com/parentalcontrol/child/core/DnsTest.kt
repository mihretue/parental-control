package com.parentalcontrol.child.core

import com.parentalcontrol.child.core.dns.DnsMessages
import com.parentalcontrol.child.core.dns.DnsName
import com.parentalcontrol.child.core.dns.DnsQuery
import com.parentalcontrol.child.core.dns.SafeSearch
import com.parentalcontrol.child.core.dns.UdpPacket
import java.io.ByteArrayOutputStream
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class DnsTest {
    private val appIp = byteArrayOf(10, 0, 0, 2)
    private val dnsIp = byteArrayOf(10, 111, 222.toByte(), 1)

    /** An IPv4/UDP packet carrying a standard query for [name]. */
    private fun queryPacket(name: String, type: Int = DnsQuery.TYPE_A, id: Int = 0x1234): ByteArray {
        val dns = ByteArrayOutputStream()
        dns.write(byteArrayOf((id shr 8).toByte(), id.toByte(), 0x01, 0x00, 0, 1, 0, 0, 0, 0, 0, 0))
        DnsName.write(name, dns)
        dns.write(byteArrayOf(0, type.toByte(), 0, 1))
        val payload = dns.toByteArray()
        val p = ByteArray(28 + payload.size)
        p[0] = 0x45; p[9] = 17
        System.arraycopy(appIp, 0, p, 12, 4)
        System.arraycopy(dnsIp, 0, p, 16, 4)
        p[20] = 0xC3.toByte(); p[21] = 0x50 // src port 50000
        p[23] = 53
        p[24] = ((8 + payload.size) shr 8).toByte(); p[25] = (8 + payload.size).toByte()
        System.arraycopy(payload, 0, p, 28, payload.size)
        return p
    }

    @Test fun parsesAQuery() {
        val p = queryPacket("WWW.Example.com")
        val q = DnsQuery.parse(p, p.size)!!
        assertEquals("www.example.com", q.name)
        assertEquals(DnsQuery.TYPE_A, q.type)
        assertEquals(0x1234, q.id)
        assertEquals(50000, q.srcPort)
    }

    @Test fun ignoresNonDns() {
        val p = queryPacket("example.com")
        p[9] = 6 // TCP
        assertNull(DnsQuery.parse(p, p.size))
    }

    @Test fun blockedAnswerIsNxdomainForTheSameQuestion() {
        val p = queryPacket("bet.example.com")
        val q = DnsQuery.parse(p, p.size)!!
        val reply = UdpPacket.reply(q, DnsMessages.blocked(q))
        assertArrayEquals(dnsIp, reply.copyOfRange(12, 16))
        assertArrayEquals(appIp, reply.copyOfRange(16, 20))
        assertEquals(0, UdpPacket.checksum(reply, 0, 20)) // valid IPv4 header checksum
        val dns = reply.copyOfRange(28, reply.size)
        assertEquals(0x12, dns[0].toInt()); assertEquals(0x34, dns[1].toInt())
        assertEquals(3, dns[3].toInt() and 0x0F) // NXDOMAIN
        assertEquals("bet.example.com", DnsName.read(dns, 12)!!.first)
    }

    @Test fun safeSearchRenamesUpstreamAnswers() {
        val p = queryPacket("www.google.com")
        val q = DnsQuery.parse(p, p.size)!!
        assertEquals("forcesafesearch.google.com", SafeSearch.substitute(q.name))
        val rewritten = DnsMessages.withName(q, "forcesafesearch.google.com")
        assertEquals("forcesafesearch.google.com", DnsName.read(rewritten, 12)!!.first)

        // Upstream: CNAME then one A record 216.239.38.120, names compressed.
        val up = ByteArrayOutputStream()
        up.write(rewritten, 0, rewritten.size)
        val upMsg = up.toByteArray()
        upMsg[2] = 0x81.toByte(); upMsg[3] = 0x80.toByte(); upMsg[7] = 2
        val rr = ByteArrayOutputStream()
        rr.write(upMsg)
        rr.write(byteArrayOf(0xC0.toByte(), 0x0C, 0, 5, 0, 1, 0, 0, 0, 60, 0, 2, 0xC0.toByte(), 0x0C)) // CNAME
        rr.write(byteArrayOf(0xC0.toByte(), 0x0C, 0, 1, 0, 1, 0, 0, 1, 0x2C, 0, 4, 216.toByte(), 239.toByte(), 38, 120))
        val answer = DnsMessages.renameAnswer(q, rr.toByteArray())
        assertNotNull(answer)
        val a = answer!!
        assertEquals("www.google.com", DnsName.read(a, 12)!!.first)
        assertEquals(1, a[7].toInt()) // one answer, the CNAME dropped
        assertArrayEquals(byteArrayOf(216.toByte(), 239.toByte(), 38, 120), a.copyOfRange(a.size - 4, a.size))
    }

    @Test fun safeSearchHosts() {
        assertEquals("restrict.youtube.com", SafeSearch.substitute("m.youtube.com"))
        assertEquals("forcesafesearch.google.com", SafeSearch.substitute("www.google.com.et"))
        assertNull(SafeSearch.substitute("mail.google.com"))
        assertNull(SafeSearch.substitute("example.com"))
    }
}
