package com.parentalcontrol.child.ui

import android.content.Intent
import android.os.Bundle
import android.view.LayoutInflater
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import com.parentalcontrol.child.R
import com.parentalcontrol.child.enforce.GuardService
import com.parentalcontrol.child.sync.SyncScheduler
import com.parentalcontrol.child.vpn.FilterVpnService

/** A checklist of the permissions protection needs. Done once, together with the parent. */
class SetupActivity : AppCompatActivity() {
    private lateinit var list: LinearLayout
    private lateinit var finish: Button

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_setup)
        list = findViewById(R.id.steps)
        finish = findViewById(R.id.finish)
        finish.setOnClickListener { startProtection() }
    }

    override fun onResume() {
        super.onResume()
        render()
    }

    @Deprecated("Needed for the VPN consent result")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        render()
    }

    private fun render() {
        list.removeAllViews()
        val inflater = LayoutInflater.from(this)
        for (step in SetupSteps.all) {
            val row = inflater.inflate(R.layout.item_step, list, false)
            val done = step.isDone(this)
            row.findViewById<TextView>(R.id.title).setText(step.title)
            row.findViewById<TextView>(R.id.description).setText(step.description)
            row.findViewById<TextView>(R.id.status).setText(
                when {
                    done -> R.string.step_done
                    step.required -> R.string.step_required
                    else -> R.string.step_recommended
                },
            )
            row.findViewById<Button>(R.id.open).apply {
                isEnabled = !done
                setOnClickListener { step.open(this@SetupActivity) }
            }
            list.addView(row)
        }
        finish.isEnabled = SetupSteps.requiredDone(this)
    }

    private fun startProtection() {
        FilterVpnService.startIfAllowed(this)
        GuardService.start(this)
        SyncScheduler.schedule(this)
        SyncScheduler.syncNow(this)
        startActivity(Intent(this, HomeActivity::class.java))
        finish()
    }
}
