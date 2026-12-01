package com.parentalcontrol.child.ui

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.View
import android.widget.Button
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import com.parentalcontrol.child.App
import com.parentalcontrol.child.R
import com.parentalcontrol.child.core.rules.BlockReason
import com.parentalcontrol.child.core.rules.Decision
import com.parentalcontrol.child.enforce.Enforcer

/** Full-screen notice shown over a blocked app, or over everything when the phone is locked. */
class BlockActivity : AppCompatActivity() {
    private var app: String = ""

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_block)
        // Back would return to the blocked app; send the child home instead.
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() = goHome()
        })
        bind(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        bind(intent)
    }

    override fun onResume() {
        super.onResume()
        // Leave as soon as the block no longer applies (parent unlocked, schedule ended).
        if (app.isEmpty()) return
        val blockedApp = app
        background({ Enforcer(this, App.graph).decide(blockedApp).blocked }) { stillBlocked ->
            if (stillBlocked.getOrDefault(true) == false) finish()
        }
    }

    private fun bind(intent: Intent) {
        app = intent.getStringExtra(EXTRA_APP) ?: ""
        val reason = BlockReason.valueOf(intent.getStringExtra(EXTRA_REASON) ?: BlockReason.LOCKED.name)
        val detail = intent.getStringExtra(EXTRA_DETAIL)
        val (title, body) = texts(reason, detail)
        findViewById<TextView>(R.id.title).text = title
        findViewById<TextView>(R.id.body).text = body

        val appLevel = reason == BlockReason.APP_BLOCKED
        findViewById<Button>(R.id.ask).apply {
            setText(if (appLevel) R.string.ask_unblock else R.string.ask_more_time)
            setOnClickListener {
                if (appLevel) RequestPrompt.unblockApp(this@BlockActivity, app) else RequestPrompt.moreTime(this@BlockActivity)
            }
            visibility = if (reason == BlockReason.LOCKED) View.GONE else View.VISIBLE
        }
        findViewById<Button>(R.id.home).setOnClickListener { goHome() }
    }

    private fun texts(reason: BlockReason, detail: String?): Pair<String, String> = when (reason) {
        BlockReason.LOCKED -> getString(R.string.block_locked_title) to getString(R.string.block_locked_body)
        BlockReason.SCHEDULE -> getString(R.string.block_schedule_title, detail ?: "") to getString(R.string.block_schedule_body)
        BlockReason.DAILY_LIMIT -> getString(R.string.block_daily_title) to getString(R.string.block_daily_body)
        BlockReason.APP_BLOCKED -> getString(R.string.block_app_title, label()) to getString(R.string.block_app_body)
        BlockReason.APP_LIMIT -> getString(R.string.block_app_limit_title, label()) to getString(R.string.block_daily_body)
        BlockReason.CATEGORY_LIMIT -> getString(R.string.block_category_title, detail ?: "") to getString(R.string.block_daily_body)
    }

    private fun label() = App.graph.catalog.label(app)

    private fun goHome() {
        startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    companion object {
        private const val EXTRA_APP = "app"
        private const val EXTRA_REASON = "reason"
        private const val EXTRA_DETAIL = "detail"

        /** Needs "Display over other apps" to open from the background. */
        fun show(context: Context, decision: Decision, app: String) {
            val intent = Intent(context, BlockActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra(EXTRA_APP, app)
                .putExtra(EXTRA_REASON, decision.reason!!.name)
                .putExtra(EXTRA_DETAIL, decision.detail)
            context.startActivity(intent)
        }
    }
}
