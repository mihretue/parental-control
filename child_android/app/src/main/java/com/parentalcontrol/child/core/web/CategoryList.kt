package com.parentalcontrol.child.core.web

/**
 * A large domain list kept as sorted 64-bit hashes: about 8 bytes per domain, so a
 * 500,000-site adult list takes ~4 MB instead of tens of MB of strings.
 */
class CategoryList private constructor(private val hashes: LongArray) {
    val size: Int get() = hashes.size

    fun contains(domain: String): Boolean = hashes.binarySearch(hash(domain)) >= 0

    companion object {
        val EMPTY = CategoryList(LongArray(0))

        /** One domain per line, as served by the backend. */
        fun fromLines(lines: Sequence<String>): CategoryList {
            val values = lines.map { it.trim().lowercase() }.filter { it.isNotEmpty() }.map(::hash).toList()
            val array = values.toLongArray()
            array.sort()
            return CategoryList(array)
        }

        /** FNV-1a 64-bit. */
        fun hash(domain: String): Long {
            var h = -0x340d631b7bdddcdbL
            for (ch in domain) {
                h = h xor ch.code.toLong()
                h *= 0x100000001b3L
            }
            return h
        }
    }
}
