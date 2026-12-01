package com.parentalcontrol.child.core.dns

/**
 * A DNS query taken from an IPv4/UDP packet read from the VPN interface.
 * [dnsPayload] is the raw DNS message; the addresses and ports are kept to build the reply.
 */
class DnsQuery(
    val id: Int,
    val name: String,
    val type: Int,
    val dnsPayload: ByteArray,
    /** Offset just after the question section in [dnsPayload]. */
    val questionEnd: Int,
    val srcIp: ByteArray,
    val dstIp: ByteArray,
    val srcPort: Int,
    val dstPort: Int,
) {
    companion object {
        const val TYPE_A = 1
        const val TYPE_AAAA = 28

        /** Returns null for anything that isn't a plain IPv4 UDP DNS query with one question. */
        fun parse(packet: ByteArray, length: Int): DnsQuery? {
            if (length < 20 || (packet[0].toInt() shr 4) != 4) return null
            val ihl = (packet[0].toInt() and 0x0F) * 4
            if (packet[9].toInt() != 17 || length < ihl + 8 + 12) return null
            val udp = ihl
            val srcPort = u16(packet, udp)
            val dstPort = u16(packet, udp + 2)
            val udpLen = u16(packet, udp + 4)
            val dnsStart = udp + 8
            val dnsLen = minOf(udpLen - 8, length - dnsStart)
            if (dnsLen < 12) return null
            val dns = packet.copyOfRange(dnsStart, dnsStart + dnsLen)

            val flags = u16(dns, 2)
            if (flags and 0x8000 != 0 || u16(dns, 4) != 1) return null // must be a query with one question
            val (name, afterName) = DnsName.read(dns, 12) ?: return null
            if (afterName + 4 > dns.size) return null
            return DnsQuery(
                id = u16(dns, 0),
                name = name.lowercase().trimEnd('.'),
                type = u16(dns, afterName),
                dnsPayload = dns,
                questionEnd = afterName + 4,
                srcIp = packet.copyOfRange(12, 16),
                dstIp = packet.copyOfRange(16, 20),
                srcPort = srcPort,
                dstPort = dstPort,
            )
        }
    }
}

internal fun u16(b: ByteArray, at: Int): Int = ((b[at].toInt() and 0xFF) shl 8) or (b[at + 1].toInt() and 0xFF)

internal fun putU16(b: ByteArray, at: Int, v: Int) {
    b[at] = (v shr 8).toByte()
    b[at + 1] = v.toByte()
}
