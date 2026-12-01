package com.parentalcontrol.child.sync

import android.content.Context
import android.util.Log
import androidx.work.Worker
import androidx.work.WorkerParameters
import com.parentalcontrol.child.App
import com.parentalcontrol.child.data.HttpException

class SyncWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        if (!App.graph.prefs.isPaired) return Result.success()
        return try {
            SyncRunner(applicationContext, App.graph).run()
            Result.success()
        } catch (e: HttpException) {
            if (e.status == 401) {
                // The parent unpaired this phone.
                Unpair.run(applicationContext)
                Result.success()
            } else {
                Result.retry()
            }
        } catch (e: Exception) {
            Log.w("Sync", "Sync failed: ${e.message}")
            Result.retry()
        }
    }
}
