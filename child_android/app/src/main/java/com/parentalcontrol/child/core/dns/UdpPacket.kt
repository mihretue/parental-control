package com.parentalcontrol.child.core.dns

/** Wraps a DNS reply in an IPv4/UDP packet addressed back to the app that asked. */
object UdpPacket {
    fun reply(query: DnsQuery, dns: ByteArray): ByteArray {
        val total = 20 + 8 + dns.size
        val p = ByteArray(total)
        p[0] = 0x45 // IPv4, 20-byte header
        putU16(p, 2, total)
        p[8] = 64 // TTL
        p[9] = 17 // UDP
        System.arraycopy(query.dstIp, 0, p, 12, 4) // from the DNS address the app used
        System.arraycopy(query.srcIp, 0, p, 16, 4) // to the app
        putU16(p, 10, checksum(p, 0, 20))

        putU16(p, 20, query.dstPort)
        putU16(p, 22, query.srcPort)
        putU16(p, 24, 8 + dns.size)
        putU16(p, 26, 0) // UDP checksum is optional over IPv4
        System.arraycopy(dns, 0, p, 28, dns.size)
        return p
    }

    fun checksum(b: ByteArray, offset: Int, length: Int): Int {
        var sum = 0L
        var i = offset
        while (i < offset + length - 1) {
            sum += u16(b, i)
            i += 2
        }
        if (length % 2 == 1) sum += (b[offset + length - 1].toInt() and 0xFF) shl 8
        while (sum shr 16 != 0L) sum = (sum and 0xFFFF) + (sum shr 16)
        return sum.inv().toInt() and 0xFFFF
    }
}
