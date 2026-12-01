package com.parentalcontrol.child.core.dns

import java.io.ByteArrayOutputStream

/** Reading and writing DNS names (labels, with compression pointers when reading). */
object DnsName {
    /** Returns the dotted name and the offset right after it in the message, or null if malformed. */
    fun read(msg: ByteArray, start: Int): Pair<String, Int>? {
        val labels = mutableListOf<String>()
        var pos = start
        var end = -1
        var jumps = 0
        while (true) {
            if (pos >= msg.size) return null
            val len = msg[pos].toInt() and 0xFF
            when {
                len == 0 -> {
                    if (end < 0) end = pos + 1
                    return labels.joinToString(".") to end
                }
                len and 0xC0 == 0xC0 -> {
                    if (pos + 1 >= msg.size || ++jumps > 16) return null
                    if (end < 0) end = pos + 2
                    pos = ((len and 0x3F) shl 8) or (msg[pos + 1].toInt() and 0xFF)
                }
                len > 63 || pos + 1 + len > msg.size -> return null
                else -> {
                    labels += String(msg, pos + 1, len, Charsets.US_ASCII)
                    pos += 1 + len
                }
            }
        }
    }

    /** Encode a dotted name as length-prefixed labels ending with a zero byte. */
    fun write(name: String, out: ByteArrayOutputStream) {
        for (label in name.trimEnd('.').split('.')) {
            if (label.isEmpty()) continue
            val bytes = label.toByteArray(Charsets.US_ASCII)
            out.write(bytes.size)
            out.write(bytes)
        }
        out.write(0)
    }
}
