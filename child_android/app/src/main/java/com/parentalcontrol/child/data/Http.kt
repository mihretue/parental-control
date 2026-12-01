package com.parentalcontrol.child.data

import java.net.HttpURLConnection
import java.net.URL

class HttpException(val status: Int, message: String) : Exception(message)

class HttpResponse(val status: Int, val body: String, val etag: String?)

/** Minimal blocking JSON-over-HTTP client. Call from background threads only. */
class Http(private val baseUrl: String, private val token: () -> String?) {
    fun get(path: String, ifNoneMatch: String? = null): HttpResponse =
        request("GET", path, null, ifNoneMatch)

    fun post(path: String, json: String): HttpResponse = request("POST", path, json, null)

    private fun request(method: String, path: String, json: String?, ifNoneMatch: String?): HttpResponse {
        val conn = URL("$baseUrl/api/v1$path").openConnection() as HttpURLConnection
        try {
            conn.requestMethod = method
            conn.connectTimeout = 15_000
            conn.readTimeout = 30_000
            conn.setRequestProperty("Accept", "application/json")
            token()?.let { conn.setRequestProperty("Authorization", "Bearer $it") }
            ifNoneMatch?.let { conn.setRequestProperty("If-None-Match", it) }
            if (json != null) {
                conn.doOutput = true
                conn.setRequestProperty("Content-Type", "application/json")
                conn.outputStream.use { it.write(json.toByteArray()) }
            }
            val status = conn.responseCode
            if (status == 304) return HttpResponse(status, "", conn.getHeaderField("ETag"))
            val stream = if (status < 400) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader()?.use { it.readText() } ?: ""
            if (status >= 400) throw HttpException(status, body)
            return HttpResponse(status, body, conn.getHeaderField("ETag"))
        } finally {
            conn.disconnect()
        }
    }
}
