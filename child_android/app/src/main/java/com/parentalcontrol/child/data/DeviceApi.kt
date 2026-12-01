package com.parentalcontrol.child.data

import org.json.JSONArray
import org.json.JSONObject

/** The backend's /device endpoints (see backend/README.md, "Child-phone contract"). */
class DeviceApi(private val http: Http) {
    fun pair(code: String, model: String, appVersion: String, pushToken: String?): JSONObject {
        val body = JSONObject()
            .put("code", code)
            .put("platform", "android")
            .put("model", model)
            .put("appVersion", appVersion)
        pushToken?.let { body.put("pushToken", it) }
        return JSONObject(http.post("/device/pair", body.toString()).body)
    }

    fun config(): JSONObject = JSONObject(http.get("/device/config").body)

    fun heartbeat(body: JSONObject): JSONObject = JSONObject(http.post("/device/heartbeat", body.toString()).body)

    fun sendEvents(events: JSONArray) {
        http.post("/device/events", JSONObject().put("events", events).toString())
    }

    fun sendUsage(date: String, apps: JSONArray) {
        http.post("/device/usage", JSONObject().put("date", date).put("apps", apps).toString())
    }

    fun sendApps(apps: JSONArray) {
        http.post("/device/apps", JSONObject().put("apps", apps).toString())
    }

    fun request(type: String, minutes: Int? = null, target: String? = null, note: String? = null): JSONObject {
        val body = JSONObject().put("type", type)
        minutes?.let { body.put("minutes", it) }
        target?.let { body.put("target", it) }
        note?.let { body.put("note", it) }
        return JSONObject(http.post("/device/requests", body.toString()).body)
    }

    fun ackCommands(ids: List<String>) {
        if (ids.isEmpty()) return
        http.post("/device/commands/ack", JSONObject().put("ids", JSONArray(ids)).toString())
    }

    /** Returns null when the list hasn't changed since [etag] (HTTP 304). */
    fun blocklist(category: String, etag: String?): HttpResponse? {
        val res = http.get("/device/blocklists/$category", etag)
        return if (res.status == 304) null else res
    }
}
