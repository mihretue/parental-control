package com.parentalcontrol.child.ui

import android.app.Activity
import java.util.concurrent.Executors

private val io = Executors.newCachedThreadPool()

/** Run [work] off the main thread, then [done] on it with the result or the error. */
fun <T> Activity.background(work: () -> T, done: (Result<T>) -> Unit) {
    io.execute {
        val result = runCatching(work)
        runOnUiThread { if (!isFinishing && !isDestroyed) done(result) }
    }
}
