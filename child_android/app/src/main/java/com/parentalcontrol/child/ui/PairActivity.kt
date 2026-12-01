package com.parentalcontrol.child.ui

import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.widget.doAfterTextChanged
import com.parentalcontrol.child.App
import com.parentalcontrol.child.BuildConfig
import com.parentalcontrol.child.R
import com.parentalcontrol.child.data.HttpException

/** The parent shows a 6-digit code in their app; it's typed here to link this phone. */
class PairActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_pair)
        val code = findViewById<EditText>(R.id.code)
        val button = findViewById<Button>(R.id.pair)
        val error = findViewById<TextView>(R.id.error)

        code.doAfterTextChanged { button.isEnabled = it?.length == 6 }
        button.setOnClickListener {
            button.isEnabled = false
            error.visibility = View.GONE
            pair(code.text.toString(), onError = { msg ->
                error.text = msg
                error.visibility = View.VISIBLE
                button.isEnabled = true
            })
        }
    }

    private fun pair(code: String, onError: (String) -> Unit) {
        val g = App.graph
        background({
            g.api.pair(code, "${Build.MANUFACTURER} ${Build.MODEL}", BuildConfig.VERSION_NAME, g.prefs.pushToken)
        }) { result ->
            result.onSuccess { res ->
                g.prefs.deviceToken = res.getString("deviceToken")
                g.prefs.deviceId = res.getString("deviceId")
                g.rules.update(res.getJSONObject("config"))
                startActivity(Intent(this, SetupActivity::class.java))
                finish()
            }.onFailure { e ->
                onError(
                    when ((e as? HttpException)?.status) {
                        404 -> getString(R.string.pair_wrong_code)
                        402 -> getString(R.string.pair_premium_needed)
                        else -> getString(R.string.error_network)
                    },
                )
            }
        }
    }
}
