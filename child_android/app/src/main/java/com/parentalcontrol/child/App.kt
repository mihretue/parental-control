package com.parentalcontrol.child

import android.app.Application
import com.parentalcontrol.child.data.AppCatalog
import com.parentalcontrol.child.data.BlocklistStore
import com.parentalcontrol.child.data.DeviceApi
import com.parentalcontrol.child.data.EventQueue
import com.parentalcontrol.child.data.Http
import com.parentalcontrol.child.data.Prefs
import com.parentalcontrol.child.data.RuleStore
import com.parentalcontrol.child.system.Notifications
import java.io.File

/** Holds the app-wide objects. Access them with `App.graph` from anywhere. */
class App : Application() {
    override fun onCreate() {
        super.onCreate()
        graph = Graph(this)
        Notifications.createChannels(this)
    }

    class Graph(app: Application) {
        val prefs = Prefs(app)
        val api = DeviceApi(Http(BuildConfig.API_URL) { prefs.deviceToken })
        val events = EventQueue(app.filesDir)
        val blocklists = BlocklistStore(File(app.filesDir, "blocklists"), prefs)
        val catalog = AppCatalog(app)
        val rules = RuleStore(prefs, blocklists)
    }

    companion object {
        lateinit var graph: Graph
            private set
    }
}
