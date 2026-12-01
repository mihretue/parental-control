package com.parentalcontrol.child.vpn

import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress

/**
 * Sends a DNS query to a real resolver outside the VPN. [protect] keeps the socket's traffic
 * from looping back into our own VPN (VpnService.protect).
 */
class UpstreamResolver(private val protect: (DatagramSocket) -> Boolean) {
    private val servers = listOf("1.1.1.1", "8.8.8.8").map { InetAddress.getByName(it) }

    /** Returns the raw DNS answer, or null if no resolver answered in time. */
    fun resolve(query: ByteArray): ByteArray? {
        for (server in servers) {
            DatagramSocket().use { socket ->
                if (!protect(socket)) return null
                socket.soTimeout = TIMEOUT_MS
                try {
                    socket.send(DatagramPacket(query, query.size, server, 53))
                    val buf = ByteArray(4096)
                    val reply = DatagramPacket(buf, buf.size)
                    socket.receive(reply)
                    return buf.copyOf(reply.length)
                } catch (e: java.io.IOException) {
                    // try the next resolver
                }
            }
        }
        return null
    }

    companion object {
        private const val TIMEOUT_MS = 3_000
    }
}
