package com.parentalcontrol.child.data

import java.io.File
import java.time.Instant
import java.util.UUID
import org.json.JSONArray
import org.json.JSONObject

/**
 * Events waiting to be sent, one JSON object per line in a file, so nothing is lost while
 * the phone is offline. Each event has a clientId, so re-sending after an error is safe.
 */
class EventQueue(dir: File) {
    private val file = File(dir, "events.jsonl")
    private val lock = Any()

    fun add(type: String, domain: String? = null, category: String? = null, appId: String? = null, meta: JSONObject? = null) {
        val event = JSONObject()
            .put("clientId", UUID.randomUUID().toString())
            .put("type", type)
            .put("occurredAt", Instant.now().toString())
        domain?.let { event.put("domain", it) }
        category?.let { event.put("category", it) }
        appId?.let { event.put("appId", it) }
        meta?.let { event.put("meta", it) }
        synchronized(lock) {
            if (file.length() > MAX_BYTES) return // offline for a long time: keep what we have
            file.appendText(event.toString() + "\n")
        }
    }

    /** Sends queued events in batches through [send]; sent events are removed. */
    fun flush(send: (JSONArray) -> Unit) {
        val lines = synchronized(lock) { if (file.exists()) file.readLines().filter { it.isNotBlank() } else emptyList() }
        if (lines.isEmpty()) return
        var sent = 0
        for (batch in lines.chunked(BATCH)) {
            send(JSONArray(batch.map { JSONObject(it) }))
            sent += batch.size
        }
        synchronized(lock) {
            // Events added while sending stay in the file.
            val now = if (file.exists()) file.readLines().filter { it.isNotBlank() } else emptyList()
            file.writeText(now.drop(sent).joinToString("") { it + "\n" })
        }
    }

    companion object {
        private const val BATCH = 500
        private const val MAX_BYTES = 5L * 1024 * 1024
    }
}
