package com.parentalcontrol.child.ui

import android.content.Intent
import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
import com.parentalcontrol.child.App

/** Entry point: sends the user to pairing, setup or the home screen. */
class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val next = when {
            !App.graph.prefs.isPaired -> PairActivity::class.java
            !SetupSteps.requiredDone(this) -> SetupActivity::class.java
            else -> HomeActivity::class.java
        }
        startActivity(Intent(this, next))
        finish()
    }
}
