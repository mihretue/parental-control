package com.parentalcontrol.child.ui

import android.content.Intent
import android.os.Bundle
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import com.parentalcontrol.child.App
import com.parentalcontrol.child.R
import com.parentalcontrol.child.core.rules.ScheduleClock
import com.parentalcontrol.child.enforce.UsageReader
import com.parentalcontrol.child.vpn.FilterVpnService

/** What the child sees in the app: time left today, the rules, and a way to ask for more time. */
class HomeActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (!App.graph.prefs.isPaired) {
            startActivity(Intent(this, MainActivity::class.java))
            finish()
            return
        }
        setContentView(R.layout.activity_home)
        findViewById<Button>(R.id.ask_time).setOnClickListener { RequestPrompt.moreTime(this) }
        findViewById<Button>(R.id.setup).setOnClickListener { startActivity(Intent(this, SetupActivity::class.java)) }
    }

    override fun onResume() {
        super.onResume()
        render()
    }

    private fun render() {
        val g = App.graph
        val rules = g.rules.rules
        findViewById<TextView>(R.id.greeting).text = getString(R.string.home_greeting, g.prefs.childName ?: "")

        background({ UsageReader(this, g.catalog).today(g.rules.zone, rules.alwaysAllowedApps).usage.totalMinutes }) { result ->
            val used = result.getOrDefault(0)
            val limit = rules.dailyLimitMinutes?.plus(rules.bonusMinutesToday)
            findViewById<TextView>(R.id.time_left).text = if (limit == null) {
                getString(R.string.no_daily_limit)
            } else {
                getString(R.string.time_left, formatMinutes(maxOf(0, limit - used)))
            }
            findViewById<TextView>(R.id.time_used).text = getString(R.string.time_used, formatMinutes(used))
        }

        val schedule = ScheduleClock.active(rules.schedules, g.rules.moment())
        findViewById<TextView>(R.id.schedule).text =
            schedule?.let { getString(R.string.schedule_now, it.name) } ?: getString(R.string.schedule_none)
        findViewById<TextView>(R.id.protection).setText(
            if (FilterVpnService.isRunning) R.string.protection_on else R.string.protection_off,
        )
    }

    private fun formatMinutes(min: Int): String =
        if (min >= 60) getString(R.string.hours_minutes, min / 60, min % 60) else getString(R.string.minutes, min)
}
