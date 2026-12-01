package com.parentalcontrol.child.vpn

import android.content.Context
import android.content.Intent
import android.net.VpnService
import android.os.ParcelFileDescriptor
import android.util.Log
import com.parentalcontrol.child.App
import com.parentalcontrol.child.core.dns.DnsQuery
import com.parentalcontrol.child.system.Notifications
import com.parentalcontrol.child.system.Tamper
import java.io.FileInputStream
import java.io.FileOutputStream
import java.util.concurrent.Executors

/**
 * A DNS-only VPN: the phone's DNS server is set to an address inside the VPN, and only that
 * address is routed through it. Web traffic itself never passes through the app.
 */
class FilterVpnService : VpnService() {
    private var tun: ParcelFileDescriptor? = null
    private var reader: Thread? = null
    private val workers = Executors.newFixedThreadPool(4)

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (tun == null) start()
        return START_STICKY
    }

    private fun start() {
        val iface = Builder()
            .setSession("Web protection")
            .addAddress(VPN_ADDRESS, 32)
            .addDnsServer(DNS_ADDRESS)
            .addRoute(DNS_ADDRESS, 32)
            .setBlocking(true)
            .establish() ?: return // the user hasn't allowed the VPN yet
        tun = iface
        isRunning = true
        val g = App.graph
        val handler = DnsHandler(g.rules, g.events, UpstreamResolver { protect(it) }) { host, category ->
            Notifications.siteBlocked(this, host, category)
        }
        reader = Thread({ loop(iface, handler) }, "dns-filter").apply { start() }
    }

    private fun loop(iface: ParcelFileDescriptor, handler: DnsHandler) {
        val input = FileInputStream(iface.fileDescriptor)
        val output = FileOutputStream(iface.fileDescriptor)
        val buf = ByteArray(32767)
        try {
            while (!Thread.interrupted()) {
                val n = input.read(buf)
                if (n <= 0) continue
                val query = DnsQuery.parse(buf, n) ?: continue
                workers.execute {
                    val reply = runCatching { handler.handle(query) }.getOrNull() ?: return@execute
                    synchronized(output) { output.write(reply) }
                }
            }
        } catch (e: Exception) {
            Log.w(TAG, "VPN loop stopped: ${e.message}")
        }
    }

    /** The user turned the VPN off or another VPN app took over. */
    override fun onRevoke() {
        Tamper.report(this, Tamper.VPN_OFF, "vpn_revoked")
        stop()
        super.onRevoke()
    }

    override fun onDestroy() {
        stop()
        workers.shutdownNow()
        super.onDestroy()
    }

    private fun stop() {
        isRunning = false
        reader?.interrupt()
        runCatching { tun?.close() }
        tun = null
    }

    companion object {
        private const val TAG = "FilterVpn"
        private const val VPN_ADDRESS = "10.111.222.2"
        private const val DNS_ADDRESS = "10.111.222.1"

        @Volatile var isRunning = false
            private set

        /** Starts the filter if the user has already allowed it (VpnService.prepare returns null). */
        fun startIfAllowed(context: Context): Boolean {
            if (prepare(context) != null) return false
            context.startService(Intent(context, FilterVpnService::class.java))
            return true
        }
    }
}
